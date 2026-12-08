import type { CSSProperties, ReactNode } from "react";
import s from "./Entrance.module.css";

/**
 * Обёртка страницы с появлением блоков: фон — сразу (вместе с фейдом слайда), блоки с
 * `data-part` (sidebar, topbar, content, assistant-bar) подъезжают снизу по очереди.
 * Обёртка — position:absolute; inset:0, на вёрстку не влияет.
 */
export function Entrance({ play = true, delay, children }: { play?: boolean; delay?: number; children: ReactNode }) {
  const style = delay === undefined ? undefined : ({ "--enter-delay": `${delay}ms` } as CSSProperties);
  return (
    <div className={s.root} data-enter={play || undefined} style={style}>
      {children}
    </div>
  );
}
