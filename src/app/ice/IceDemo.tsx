"use client";

import { useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { ArrowRightIcon } from "@/components/icons/ArrowRightIcon";
import { PlayerStrip } from "@/components/screens/PlayerStrip/PlayerStrip";
import { Welcome } from "@/components/screens/Welcome/Welcome";
import { asset } from "@/lib/basePath";
import type { Scenario, ScenarioId } from "@/scenarios";
import { BossDashboard } from "@/slides/large/boss/BossDashboard";
import { HomeDashboard } from "@/slides/small/home/HomeDashboard";
import styles from "./ice.module.css";

export const segments: Record<ScenarioId, Scenario> = {
  small: {
    id: "small",
    title: "ММБ",
    slides: [{ id: "ice-small", alt: "Предприниматель", component: () => <HomeDashboard /> }],
  },
  large: {
    id: "large",
    title: "КСБ",
    slides: [{ id: "ice-large", alt: "Альфа-Босс", component: () => <BossDashboard /> }],
  },
};

function subscribe(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

export function show(id?: ScenarioId, game = false) {
  window.location.hash = id ? id + (game ? "/ice" : "") : "";
}

export type GameProps = { from: ScenarioId; onPreviewNext?: (next: ScenarioId) => void };

export function IceDemo({ Game, preload }: { Game: ComponentType<GameProps>; preload?: ReactNode }) {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => "",
  );
  const [id, step] = hash.slice(1).split("/");
  if (id !== "small" && id !== "large") {
    return <Welcome viewed={new Set()} onSelect={show} />;
  }
  if (step === "ice") return <Game key={id} from={id} />;

  return (
    <>
      <PlayerStrip
        key={id}
        scenario={segments[id]}
        index={0}
        hasContinuation
        onNext={() => show(id, true)}
        onPrev={() => show()}
        onRestart={() => show()}
      />
      {preload}
    </>
  );
}

export function GameFrame({
  from,
  onPreviewNext,
  minimal = false,
  resetLabel = "Расколоть заново",
  count,
  total,
  revealed,
  reset,
  hint,
  children,
}: GameProps & {
  minimal?: boolean;
  resetLabel?: string;
  count: number;
  total: number;
  revealed: boolean;
  reset: () => void;
  hint: string;
  children: ReactNode;
}) {
  const next = segments[from === "small" ? "large" : "small"];
  const broken = count === total;
  const action = "Перейти в " + next.title;
  const quiet = minimal || !!onPreviewNext;
  const title = revealed ? next.slides[0].alt : count >= total - 2 ? "Ещё немного" : "Расколите лёд";
  return (
    <main className={styles.game} data-breaking={broken && !revealed}>
      {!onPreviewNext && (
        <button className={styles.back} aria-label="Назад к дашборду" onClick={() => show(from)}>
          <ArrowRightIcon />
        </button>
      )}
      {!quiet && (
        <h1 className={styles.title} aria-live="polite">
          {title}
        </h1>
      )}
      <button className={styles.reset} aria-label={resetLabel} onClick={reset}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/svg/player/arrow-triangle-round-cw.svg")} alt="" />
      </button>

      {children}
      {(!quiet || revealed) && (
        <div className={styles.footer}>
          {revealed ? (
            <button className={styles.continue} onClick={() => (onPreviewNext ?? show)(next.id)}>
              {action} <ArrowRightIcon />
            </button>
          ) : (
            <>
              <p>{hint}</p>
              <div
                className={styles.progress}
                role="progressbar"
                aria-label="Удары по льду"
                aria-valuenow={count}
                aria-valuemin={0}
                aria-valuemax={total}
              >
                {Array.from({ length: total }, (_, i) => (
                  <span key={i} data-active={i < count} />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </main>
  );
}
