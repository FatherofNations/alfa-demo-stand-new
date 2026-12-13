import { useEffect, useRef } from "react";
import { CursorView } from "@/components/CursorLab/cursorView";
import { PROTOTYPE_TUNING } from "@/components/TapCue/cursorConfig";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { cupOrb } from "./geometry";
import { cupZoom } from "./entry";
import styles from "./cup.module.css";

// CursorView animates a press and its dot wave. A coordinate-only goal has
// no linked element and this component has no access to the game controls.
export function CupCue({ melting }: { melting: boolean }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const stage = layer.current!;
    if (reducedMotion()) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
    const w = stage.clientWidth / rem,
      h = stage.clientHeight / rem;
    const zoom = cupZoom(stage.clientWidth, stage.clientHeight) / rem;
    const tuning = {
      ...PROTOTYPE_TUNING,
      size: Math.max(PROTOTYPE_TUNING.size, 0.94 / rem),
      wave: Math.max(PROTOTYPE_TUNING.wave, 82 / rem),
    };
    const view = new CursorView(stage, tuning);
    view.waveDotScale = Math.max(1, 1.22 / rem);
    const x = w / 2,
      y = h / 2 - cupOrb.center.y * zoom;
    view.sim.place({ x: Math.min(w - 61 * tuning.size, x + 445 * zoom), y: y + 210 * zoom }, -2.57);
    view.sim.glideBy(25 * zoom, -67 * zoom, 0.48);
    view.body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
    const move = window.setTimeout(() => {
      view.go({ goal: { x, y, reach: 94 * zoom, bounds: { w, h }, hold: melting ? 0.44 : undefined } });
    }, 510);
    let finish: number;
    view.onPress = () => {
      view.body.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 320,
        delay: melting ? 510 : 220,
        fill: "forwards",
        easing: "ease-in-out",
      });
      finish = window.setTimeout(dispose, 1150);
    };
    function dispose() {
      window.clearTimeout(move);
      window.clearTimeout(finish);
      window.removeEventListener("resize", dispose);
      view.destroy();
    }
    window.addEventListener("resize", dispose);
    return dispose;
  }, [melting]);
  return <div ref={layer} data-cue className={styles.overlay} aria-hidden="true" />;
}
