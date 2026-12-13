import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useRef, useState, type PointerEvent } from "react";
import { Vector2 } from "three";
import { asset } from "@/lib/basePath";
import { GameFrame, type GameProps, segments, show } from "../ice/IceDemo";
import { iceSound } from "../ice-3d/audio";
import { awardHits, type Award } from "./geometry";
import { CupCue } from "./CupCue";
import { FrostTrail, type Brush } from "./FrostTrail";
import { World, type Controls, type LoadEvents, type Pick } from "./World";
import styles from "../ice-3d/game.module.css";
import cup from "./cup.module.css";

export { preload } from "./World";

// Keep positions and negative time offsets stable across hits and restarts.
// CSS runs this background independently of the demand-rendered WebGL scene.
const snowflakes = Array.from({ length: 84 }, (_, i) => {
  const phase = (Math.abs(Math.sin((i + 1) * 12.9898)) * 43758.5453) % 1;
  const depth = ((i + 1) * 0.414214) % 1;
  const seconds = 32 - depth * 17;
  return (
    <i
      key={i}
      style={{
        left: `${((i * 37.7123) % 106) - 3}%`,
        width: `${1.5 + 6 * depth ** 3}px`,
        opacity: 0.16 + 0.34 * ((i * 0.754877) % 1),
        animationDuration: `${seconds}s`,
        animationDelay: `-${phase * seconds}s`,
      }}
    />
  );
});
type Drag = {
  target: Pick | null;
  pointer: number;
  x: number;
  y: number;
  time: number;
  moved: boolean;
  vx: number;
  vy: number;
};

type Props = GameProps & LoadEvents & { kind: Award; melting?: boolean };
export default function Game({ kind, melting = false, from, onReady, onFailure, onPreviewNext }: Props) {
  const total = awardHits(kind);
  const isCup = kind === "cup";
  const frost = useRef<Brush>(null);
  const [cue, setCue] = useState<"waiting" | "active" | "off">("waiting");
  const [count, setCount] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [muted, setMuted] = useState(false);
  const controls = useRef<Controls>(null);
  const drag = useRef<Drag | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const next = segments[from === "small" ? "large" : "small"];
  const locked = count === total && !revealed;
  function stopSound() {
    void audio.current?.close();
    audio.current = null;
  }
  useEffect(() => stopSound, []);
  function sound(final: boolean) {
    if (melting || muted || !window.AudioContext) return;
    audio.current ??= new AudioContext();
    iceSound(audio.current, final);
  }
  function cancel() {
    if (drag.current && melting) controls.current?.warm(null);
    drag.current = null;
  }
  useEffect(() => {
    const blur = () => {
      if (drag.current) controls.current?.warm(null);
      drag.current = null;
    };
    window.addEventListener("blur", blur);
    return () => window.removeEventListener("blur", blur);
  }, []);

  function aim(e: PointerEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.parentElement!.getBoundingClientRect();
    const x = e.clientX - rect.left,
      y = e.clientY - rect.top;
    return controls.current?.pick(new Vector2((2 * x) / rect.width - 1, 1 - (2 * y) / rect.height)) ?? null;
  }
  function paint(e: PointerEvent<HTMLButtonElement>, first: boolean) {
    const rect = e.currentTarget.getBoundingClientRect();
    frost.current?.draw(e.clientX - rect.left, e.clientY - rect.top, first);
  }
  function start(e: PointerEvent<HTMLButtonElement>) {
    if (locked || !e.isPrimary || e.button !== 0) return;
    setCue("off");
    const target = aim(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (!target) paint(e, true);
    else if (melting && !revealed) {
      controls.current?.warm(target, true);
    } else controls.current?.spin(0, 0);
    drag.current = {
      target,
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      time: e.timeStamp,
      moved: false,
      vx: 0,
      vy: 0,
    };
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d) {
      if (isCup && !locked && e.pointerType === "mouse") {
        e.currentTarget.dataset.hover = aim(e) ? (melting || revealed ? "press" : "turn") : "";
      }
      return;
    }
    if (d.pointer !== e.pointerId) return;
    // The pointer owns one gesture until release. Drawing across the
    // silhouette can never accidentally turn, break or warm the cup.
    if (!d.target) return paint(e, false);
    if (revealed || locked) return;
    if (melting) return controls.current?.warm(aim(e));
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    const speed =
      Math.PI /
      (isCup
        ? Math.min(e.currentTarget.clientHeight * 0.82, e.currentTarget.clientWidth)
        : e.currentTarget.clientHeight);
    const dt = Math.max(0.008, (e.timeStamp - d.time) / 1000);
    controls.current?.turn(dx * speed, dy * speed);
    Object.assign(d, {
      moved: true,
      x: e.clientX,
      y: e.clientY,
      time: e.timeStamp,
      vx: (dx * speed) / dt,
      vy: (dy * speed) / dt,
    });
  }
  function end(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    if (!d.target) return;
    if (melting && d.target !== "orb") return controls.current?.warm(null);
    if (d.moved || Math.hypot(e.clientX - d.x, e.clientY - d.y) >= 6) {
      if (e.timeStamp - d.time < 90 && !revealed) controls.current?.spin(d.vx, d.vy);
    } else controls.current?.tap(d.target);
  }
  function keyboardPress() {
    setCue("off");
    const target = controls.current?.pick();
    if (!target) return;
    if (melting && !revealed) {
      controls.current?.warm(target, true);
      controls.current?.warm(null);
    } else controls.current?.tap(target);
  }
  return (
    <GameFrame
      from={from}
      onPreviewNext={onPreviewNext}
      minimal={isCup}
      resetLabel={melting ? "Начать таяние заново" : undefined}
      count={count}
      total={total}
      revealed={revealed}
      hint="Вращайте компас и нажимайте на лёд, чтобы очистить циферблат"
      reset={() => {
        cancel();
        setCue("waiting");
        frost.current?.clear();
        stopSound();
        controls.current?.reset();
        setCount(0);
        setRevealed(false);
      }}
    >
      {!melting && (
        <button
          type="button"
          className={styles.sound}
          aria-label="Звук"
          aria-pressed={!muted}
          onClick={() => {
            stopSound();
            setMuted(!muted);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={asset("/svg/onboarding/sound.svg")} alt="" />
        </button>
      )}
      <div
        className={styles.stage}
        style={{
          background:
            kind === "compass"
              ? "radial-gradient(circle min(48dvh,73vw) at 50% 48%, #053e2b, #041711 58%, #000 95%)"
              : next.id === "small"
                ? "radial-gradient(circle min(52dvh,75vw) at 50% 48%, #570515, #140306 56%, #000 94%)"
                : "radial-gradient(circle min(52dvh,75vw) at 50% 48%, #063578, #030b1d 56%, #000 94%)",
        }}
      >
        <div className={styles.snow} data-snow aria-hidden="true">
          {snowflakes}
        </div>
        {isCup && <FrostTrail ref={frost} />}
        <Canvas
          onCreated={({ gl }) => {
            gl.debug.onShaderError = onFailure;
          }}
          frameloop="demand"
          orthographic
          camera={{ near: 1, far: 4000, position: [0, 0, 1800] }}
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: true }}
        >
          <Suspense fallback={null}>
            <World
              ref={controls}
              kind={kind}
              melting={melting}
              onSettled={() => setCue((v) => (v === "waiting" ? "active" : v))}
              small={next.id === "small"}
              onReady={() => {
                onReady();
                setLoaded(true);
              }}
              onFailure={onFailure}
              onHit={(value) => {
                setCount(value);
                sound(value === total);
              }}
              onDone={() => setRevealed(true)}
              onContinue={() => (onPreviewNext ?? show)(next.id)}
            />
          </Suspense>
        </Canvas>
        {loaded ? (
          <button
            className={isCup ? cup.surface : styles.target}
            style={isCup ? undefined : { borderRadius: revealed ? "50%" : "14%" }}
            data-orb={revealed}
            aria-disabled={locked}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onLostPointerCapture={cancel}
            onPointerCancel={cancel}
            onClick={(e) => {
              if (!e.detail && !locked) keyboardPress();
            }}
            onKeyDown={(e) => {
              if (count === total || melting) return;
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                setCue("off");
                controls.current?.turn(e.key === "ArrowLeft" ? -0.22 : 0.22, 0);
              }
            }}
            aria-label={revealed ? "Перейти в " + next.title : melting ? "Растопить лёд" : "Ударить по льду"}
          />
        ) : (
          <p className={styles.loading} role="status">
            Загружаем лёд…
          </p>
        )}
        {cue === "active" && <CupCue melting={melting} />}
      </div>
    </GameFrame>
  );
}
