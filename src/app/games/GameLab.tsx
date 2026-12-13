"use client";

import { useSyncExternalStore } from "react";
import { ArrowRightIcon } from "@/components/icons/ArrowRightIcon";
import { asset } from "@/lib/basePath";
import type { ScenarioId } from "@/scenarios";
import { segments } from "../ice/IceDemo";
import { GameBoundary as Sphere } from "../ice-3d/Demo3D";
import { GameBoundary as Award } from "../ice-awards/AwardDemo";
import styles from "./games.module.css";

const modes = [
  { id: "cup", label: "Раскол", full: "Кубок · раскол" },
  { id: "melt", label: "Таяние", full: "Кубок · таяние" },
  { id: "compass", label: "Компас" },
  { id: "sphere", label: "Шар" },
] as const;

function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}
function address(from: ScenarioId, mode: string) {
  return "#" + from + "/ice/" + mode;
}

export function GameLab() {
  const hash = useSyncExternalStore(
    subscribe,
    () => location.hash,
    () => null,
  );
  const [segment, , selected] = (hash ?? "").slice(1).split("/");
  const from = segment === "small" ? "small" : "large";
  const to = from === "small" ? "large" : "small";
  const mode = modes.find((m) => m.id === selected)?.id ?? "cup";
  const next = (id: ScenarioId) => {
    location.hash = address(id, mode);
  };

  return (
    <div data-portrait-preview className={styles.lab}>
      <nav className={styles.modes} aria-label="Финальные игры">
        {modes.map((m) => (
          <a
            key={m.id}
            href={address(from, m.id)}
            aria-current={mode === m.id ? "page" : undefined}
            aria-label={"full" in m ? m.full : m.label}
          >
            {"full" in m ? (
              <>
                <span>{m.full}</span>
                <span className={styles.short}>{m.label}</span>
              </>
            ) : (
              m.label
            )}
          </a>
        ))}
        <select
          aria-label="Выбрать игру"
          value={mode}
          onChange={(e) => {
            location.hash = address(from, e.currentTarget.value);
          }}
        >
          {modes.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/svg/benefits/chevron-down.svg")} alt="" />
      </nav>
      <button
        type="button"
        className={styles.switch}
        aria-label={"Сменить персону. Сейчас из " + segments[from].title + " в " + segments[to].title}
        title="Сменить персону"
        onClick={() => next(to)}
      >
        <span>{segments[from].title}</span>
        <ArrowRightIcon />
        {segments[to].title}
      </button>
      {hash !== null && (
        <div key={from + mode}>
          {mode === "sphere" ? (
            <Sphere from={from} onPreviewNext={next} />
          ) : (
            <Award
              from={from}
              kind={mode === "compass" ? "compass" : "cup"}
              melting={mode === "melt"}
              onPreviewNext={next}
            />
          )}
        </div>
      )}
    </div>
  );
}
