"use client";

import { useEffect, useRef } from "react";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { AssistantSurface } from "./AssistantCharacter";
import { NEUTRAL_EYES, blinkAt, idleAt, projectEye, radians } from "./eyes";
import styles from "./AssistantCharacter.module.css";

/** Как часто моргает (с), сколько длится моргание (с) */
const BLINK_EVERY = 3.6;
const BLINK = 0.25;

/**
 * Живой шарик Альфа-Интеллекта — тот же, что в первом входе: глянцевая поверхность и глаза,
 * которые чуть «дышат» (idleAt), смотрят в сторону gaze и моргают. Размер — от родителя.
 */
export function LiveAssistant({
  className,
  gaze = [0, 0],
}: {
  className?: string;
  /** Куда смотрит: [поворот вправо, наклон вниз] в градусах */
  gaze?: [yaw: number, pitch: number];
}) {
  const eyes = useRef<SVGGElement>(null);
  const [yaw, pitch] = gaze;

  useEffect(() => {
    const group = eyes.current;
    if (!group) return;
    const paths = group.querySelectorAll("path");
    const draw = (seconds: number) => {
      const idle = idleAt(seconds, Math.min(1, Math.hypot(yaw, pitch) / 16));
      const since = seconds % BLINK_EVERY;
      const blink = blinkAt(since - (BLINK_EVERY - BLINK), BLINK);
      const pose = {
        yaw: radians(yaw) + idle.yaw,
        pitch: radians(pitch) + idle.pitch,
        blink,
        squeeze: 0,
        rounding: blink,
      };
      paths[0].setAttribute("d", projectEye(0, pose));
      paths[1].setAttribute("d", projectEye(1, pose));
    };
    if (reducedMotion()) {
      draw(0);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      draw((now - start) / 1000 + 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [yaw, pitch]);

  return (
    <div className={className} aria-hidden="true">
      <div className={styles.live}>
        <AssistantSurface />
        <svg className={styles.layer} viewBox="0 0 200 200" fill="white">
          <g ref={eyes}>
            {NEUTRAL_EYES.map((path) => <path key={path} d={path} />)}
          </g>
        </svg>
      </div>
    </div>
  );
}
