"use client";

import { useId, useState } from "react";
import s from "./ReminderCard.module.css";

/** В обоих чатах подробности открываются на месте, без сдвига ленты. */
export function ReminderCard({ title, subtitle, detailTitle, detail }: {
  title: string;
  subtitle: string;
  detailTitle: string;
  detail: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const details = useId();
  return (
    <article className={s.card} aria-label="Напоминание создано" data-slide-action="">
      <span className={s.icon} aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 6.5V12L9 15" />
        </svg>
      </span>
      <div className={s.copy}>
        <div aria-hidden={expanded}>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        <div id={details} aria-hidden={!expanded}>
          <h3>{detailTitle}</h3>
          <p>{detail}</p>
        </div>
      </div>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={details}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? "Закрыть" : "Открыть"}
      </button>
    </article>
  );
}
