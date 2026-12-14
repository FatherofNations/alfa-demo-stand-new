"use client";

import { ReminderCard } from "@/components/assistant/ReminderCard";
import type { ChatStep } from "@/components/assistant/AssistantChat";
import type { WizardStep } from "@/components/assistant/ChatWizard";
import { DEPOSIT } from "../expert/scenarioData";
import s from "./DepositReminder.module.css";

export const REMINDER_SUGGESTION = "Напомни позднее, когда депозит вернётся";

export const REMINDER_STEPS: WizardStep[] = [
  {
    label: "Уточняю данные",
    back: true,
    title: "Что нужно сделать после возврата депозита",
    options: [
      { label: `Отложить ${DEPOSIT.payment} на кредит` },
      { label: `Разместить ${DEPOSIT.remainder}` },
      { label: "Оба действия" },
    ],
    pick: 0,
    submit: "Далее",
  },
  {
    label: "Уточняю данные",
    back: true,
    title: "Когда вам напомнить",
    options: [{ label: "Завтра" }, { label: DEPOSIT.cancelBy }, { label: "В конце срока депозита" }],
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
        subtitle={`${DEPOSIT.renewal} · ${channel}`}
        detailTitle={`Напомню ${DEPOSIT.renewal} в этом чате`}
        detail={`Когда вернётся депозит, оставьте ${DEPOSIT.payment} на платёж по кредиту ${DEPOSIT.due}.`}
      />
    ),
    actions: true,
  },
];
