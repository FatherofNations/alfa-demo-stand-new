"use client";

import { useEffect, useState } from "react";
import {
  activeScope,
  clearLocalPaths,
  clearScope,
  expectedKeys,
  isRecording,
  localPaths,
  startRecorder,
  subscribeExpected,
  subscribePaths,
} from "./cursorRecord";
import s from "./RecordPanel.module.css";

/**
 * Панель режима записи (`?record`): сколько путей записано, каких кликов ждёт текущий слайд,
 * скачать JSON для src/lib/cursorPaths.json, очистить.
 */
export function RecordPanel() {
  const [on, setOn] = useState(false);
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!isRecording()) return;
    startRecorder();
    const id = setTimeout(() => setOn(true));
    const bump = () => setTick((v) => v + 1);
    const a = subscribePaths(bump);
    const b = subscribeExpected(bump);
    // активный слайд меняется без событий записи — освежаем панель
    const poll = setInterval(bump, 400);
    return () => {
      clearTimeout(id);
      a();
      b();
      clearInterval(poll);
    };
  }, []);
  if (!on) return null;

  const paths = localPaths().paths;
  const scope = activeScope();
  const keys = Object.keys(paths);
  const here = keys.filter((k) => k.startsWith(`${scope}#`));
  const waiting = expectedKeys().filter((k) => k.startsWith(`${scope}#`) && !paths[k]);

  const download = () => {
    const blob = new Blob([JSON.stringify(localPaths(), null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "cursorPaths.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <aside className={s.panel} onPointerDown={(e) => e.stopPropagation()}>
      <div className={s.title}>
        <i className={s.dot} />
        Запись курсора · {keys.length}
      </div>
      <div className={s.scope}>{scope}</div>
      <ul className={s.list}>
        {here.map((k) => (
          <li key={k} className={s.done}>✓ {k.slice(scope.length)}</li>
        ))}
        {waiting.map((k) => (
          <li key={k}>○ {k.slice(scope.length)}</li>
        ))}
        {!here.length && !waiting.length && <li className={s.muted}>на этом экране кликов нет — «Далее»</li>}
      </ul>
      <div className={s.buttons}>
        <button type="button" onClick={download} disabled={!keys.length}>Скачать</button>
        <button type="button" onClick={() => clearScope(scope)} disabled={!here.length}>Сбросить экран</button>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Удалить все записанные пути?")) clearLocalPaths();
          }}
          disabled={!keys.length}
        >
          Очистить всё
        </button>
      </div>
    </aside>
  );
}
