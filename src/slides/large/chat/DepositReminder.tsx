"use client";

import { useId, useState } from "react";
import type { ChatStep } from "@/components/assistant/AssistantChat";
import type { WizardStep } from "@/components/assistant/ChatWizard";
import s from "./DepositReminder.module.css";

export const REMINDER_SUGGESTION = "Напомни позднее, когда депозит вернётся";

export const REMINDER_STEPS: WizardStep[] = [
  {
    label: "Уточняю данные",
    back: true,
    title: "Что нужно сделать после возврата депозита",
    options: [
      { label: "Отложить 4,5 млн ₽ на кредит" },
      { label: "Разместить 18,5 млн ₽" },
      { label: "Оба действия" },
    ],
    pick: 0,
    submit: "Далее",
  },
  {
    label: "Уточняю данные",
    back: true,
    title: "Когда вам напомнить",
    options: [{ label: "Завтра" }, { label: "28 декабря" }, { label: "В конце срока депозита" }],
    pick: 2,
    submit: "Далее",
  },
  {
    label: "Уточняю данные",
    back: true,
    title: "Как вам напомнить",
    options: [{ label: "В этом чате" }, { label: "Пуш-уведомлением" }, { label: "По электронной почте" }],
    pick: 0,
    submit: "Создать напоминание",
  },
];

const [task, when, channel] = REMINDER_STEPS.map(({ options, pick }) => options[pick].label);

function ReminderCard() {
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
          <h3>{task}</h3>
          <p>27 декабря · {channel}</p>
        </div>
        <div id={details} aria-hidden={!expanded}>
          <h3>Напомню 27 декабря в этом чате</h3>
          <p>Когда вернётся депозит, оставьте 4,5 млн ₽ на платёж по кредиту 30 декабря.</p>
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

export const REMINDER_REQUEST: ChatStep[] = [
  { kind: "remove", id: "forecast-suggestions", withNext: true },
  { kind: "user", text: REMINDER_SUGGESTION, time: "12:30", width: 336 },
];

export const REMINDER_RESULT: ChatStep[] = [
  {
    kind: "user",
    grouped: true,
    withNext: true,
    time: "12:30",
    text: (
      <dl className={s.summary}>
        <dt>Что сделать</dt><dd>{task}</dd>
        <dt>Когда</dt><dd>{when}</dd>
        <dt>Как</dt><dd>{channel}</dd>
      </dl>
    ),
  },
  { kind: "assistant", thinking: "Создаю напоминание...", typingMs: 2000, content: <ReminderCard />, actions: true },
];
