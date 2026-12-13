"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { asset } from "@/lib/basePath";
import { ArrowRightIcon } from "@/components/icons/ArrowRightIcon";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { officeAt, stops, type Stop } from "./path";
import { Poster } from "./Poster";
import { useTour } from "./useTour";
import styles from "./office.module.css";

const people = {
  small: { name: "Предприниматель", segment: "ММБ", floor: 1, to: "К предпринимателю" },
  large: { name: "Финансист", segment: "КСБ", floor: 3, to: "К финансисту" },
};
type Id = keyof typeof people;

function Avatar({ id }: { id: Id }) {
  return (
    <span aria-hidden="true" className={styles.avatar} data-portrait={id}>
      <span style={{ backgroundImage: "url(" + asset("/offices/" + id + ".webp") + ")" }} />
    </span>
  );
}

function navigate(id: string) {
  window.location.hash = id;
}
function nearest(t: number): Stop {
  return t < 0.25 ? "small" : t > 0.75 ? "large" : "street";
}
type Drag = { x: number; y: number; at: number; pointer: number; axis?: "x" | "y" };

export default function Tour({ initial, auto }: { initial: Stop; auto: boolean }) {
  const { mode, view, canvas, video, weather, engine, slider, go, cancelTrip } = useTour(initial, auto);
  const [hover, setHover] = useState<Id | null>(null);
  const drag = useRef<Drag | null>(null);
  const { target, phase } = view,
    idle = phase === "idle",
    ready = mode !== "loading";
  const next = target === "small" ? "large" : "small";
  const outside = target === "street" && idle;

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!ready || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.key === "Escape") go("street");
      else if (e.target instanceof HTMLInputElement) return;
      else if (e.key === "ArrowRight" || e.key === "ArrowUp") go("large");
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") go("small");
      else if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        if (!idle) engine.current?.pause();
        else go(next);
      } else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !e.isPrimary || !ready) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      at: engine.current?.progress() ?? stops[target],
      pointer: e.pointerId,
    };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const game = engine.current,
      d = drag.current;
    const w = e.currentTarget.clientWidth,
      h = e.currentTarget.clientHeight;
    if (!d) {
      if (e.pointerType === "mouse") {
        game?.aim((2 * e.clientX) / w - 1, 1 - (2 * e.clientY) / h);
        setHover(outside ? officeAt(e.clientX, e.clientY, w, h) : null);
      }
      return;
    }
    if (d.pointer !== e.pointerId) return;
    const dx = e.clientX - d.x,
      dy = d.y - e.clientY;
    if (!d.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      d.axis = Math.abs(dy) > Math.abs(dx) ? "y" : "x";
      cancelTrip();
      setHover(null);
    }
    game?.seek(d.at + (d.axis === "y" ? dy / h : dx / w) * 1.25);
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current,
      game = engine.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    if (d.axis) {
      if (!game || reducedMotion()) {
        const forward = d.axis === "y" ? e.clientY < d.y : e.clientX > d.x;
        go(d.at === 0.5 ? (forward ? "large" : "small") : "street");
      } else go(nearest(game.progress()));
    } else if (!idle) game?.pause();
    else if (outside) {
      const at = officeAt(e.clientX, e.clientY, e.currentTarget.clientWidth, e.currentTarget.clientHeight);
      if (at) go(at);
    }
    setHover(null);
  }
  function release() {
    if (drag.current?.axis && engine.current) go(nearest(engine.current.progress()));
    drag.current = null;
  }

  return (
    <main
      className={styles.tour}
      data-phase={phase}
      data-stop={target}
      data-render={mode}
      aria-label="Офисы Альфа-Банка"
    >
      <div
        className={styles.stage}
        data-window={(outside && hover) || undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerLeave={() => {
          engine.current?.aim(0, 0);
          setHover(null);
        }}
        onLostPointerCapture={release}
        onPointerCancel={release}
      >
        <canvas ref={canvas} aria-hidden="true" data-office-camera />
        <video ref={video} aria-hidden="true" playsInline muted preload="none" disablePictureInPicture />
        <canvas ref={weather} aria-hidden="true" data-office-snow />
        {(!ready || mode === "static") && <Poster stop={target} loading={!ready} />}
      </div>
      <div className={styles.shade} />
      {ready && (
        <div className={styles.hud}>
          {idle && (
            <header className={styles.header}>
              <button
                className={styles.pill}
                aria-label={target === "street" ? "К выбору сегмента" : undefined}
                onClick={() => navigate(target === "street" ? "start" : target + "/dashboard")}
              >
                <ArrowRightIcon className={styles.flip} />
                <span>{target === "street" ? "К выбору сегмента" : "Дашборд"}</span>
              </button>
              {target !== "street" && (
                <button className={styles.pill} onClick={() => go("street")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img alt="" src={asset("/svg/welcome/house-line.svg")} />
                  Здание
                </button>
              )}
            </header>
          )}
          {idle &&
            (target === "street" ? (
              <div className={styles.choices} role="group" aria-label="Выберите офис">
                {(["small", "large"] as const).map((id) => (
                  <button
                    key={id}
                    className={styles.choice}
                    data-person={id}
                    data-hover={hover === id || undefined}
                    onClick={() => go(id)}
                  >
                    <Avatar id={id} />
                    <span>
                      <b>{people[id].name}</b>
                      <small>
                        {people[id].segment} · {people[id].floor}-й этаж
                      </small>
                    </span>
                    <ArrowRightIcon />
                  </button>
                ))}
              </div>
            ) : (
              <footer className={styles.footer}>
                <div className={styles.caption} aria-live="polite">
                  <p>
                    {people[target].segment} · {people[target].floor}-й этаж
                  </p>
                  <h1>{people[target].name}</h1>
                </div>
                <button className={styles.change} onClick={() => go(next)}>
                  <Avatar id={next} />
                  <span>{people[next].to}</span>
                  <ArrowRightIcon />
                </button>
              </footer>
            ))}
        </div>
      )}
      <div className={styles.transport} hidden={idle}>
        <button onClick={() => go("small")} aria-label="В офис предпринимателя">
          <Avatar id="small" />
        </button>
        <input
          ref={slider}
          type="range"
          min="0"
          max="1000"
          defaultValue={stops[initial] * 1000}
          aria-label="Положение камеры"
          onInput={(e) => engine.current?.seek(e.currentTarget.valueAsNumber / 1000)}
        />
        <button onClick={() => go("large")} aria-label="В офис финансиста">
          <Avatar id="large" />
        </button>
        <button className={styles.pause} onClick={() => engine.current?.pause()}>
          {phase === "paused" ? "Продолжить" : "Пауза"}
        </button>
      </div>
    </main>
  );
}
