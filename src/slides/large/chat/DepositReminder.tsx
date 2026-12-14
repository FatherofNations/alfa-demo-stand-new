"use client";

import { ReminderCard } from "@/components/assistant/ReminderCard";
import type { ChatStep } from "@/components/assistant/AssistantChat";
import type { WizardStep } from "@/components/assistant/ChatWizard";
import { DEPOSIT_DATES } from "../expert/scenarioData";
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
  {
    kind: "assistant",
    thinking: "Создаю напоминание...",
    typingMs: 2000,
    content: (
      <ReminderCard
        title={task}
        subtitle={`${DEPOSIT_DATES.renewal} · ${channel}`}
        detailTitle={`Напомню ${DEPOSIT_DATES.renewal} в этом чате`}
        detail="Когда вернётся депозит, оставьте 4,5 млн ₽ на платёж по кредиту 30 декабря."
      />
    ),
    actions: true,
  },
];
