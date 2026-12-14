"use client";

import { useState } from "react";
import { AssistantChat, type ChatStep } from "@/components/assistant/AssistantChat";
import { Link } from "@/components/assistant/messages";
import { ReminderCard } from "@/components/assistant/ReminderCard";
import { useLater } from "@/components/motion/Camera";
import { useTapThen } from "@/components/TapCue/tapCue";
import { PointsLinks } from "./PointsScreen";
import { ForecastChart } from "./ForecastChart";
import s from "./PointsScreen.module.css";

const threshold = "3 000 баллов";
const reminder = {
  kind: "suggestions",
  id: "points-threshold",
  items: [`Когда накопится ${threshold}`, "Когда накопится 4 000 баллов", "Указать другое количество"],
} satisfies ChatStep;
const plan = {
  kind: "suggestions",
  id: "salary-plan",
  items: ["Составь план, чтобы выплатить зарплату вовремя"],
} satisfies ChatStep;
export const transferOptions = {
  kind: "suggestions",
  id: "salary-suggestions",
  items: ["Перевести деньги из другого банка", "Воспользоваться овердрафтом"],
} satisfies ChatStep;

const firstOption = (group: string) => `[data-suggestions="${group}"] [data-suggestion="0"]`;
export const TRANSFER_TAP = firstOption(transferOptions.id);

const OFFER: ChatStep[] = [
  { kind: "tag", text: "Сегодня" },
  { kind: "user", text: "Настроить автоматический обмен баллов на рубли", time: "12:30", width: 336 },
  {
    kind: "assistant",
    thinking: "Проверяю условия обмена...",
    content: (
      <div className={s.answer}>
        <PointsLinks title="Может пригодиться" links={["Обмен баллов на рубли", "Предложения партнёров"]} />
        <p className={s.p}>
          Вы писали в комментарии к отзыву, что хотели бы обменивать баллы автоматически.
          Пока такой возможности нет.
        </p>
        <p className={s.p}>
          Баллы можно обменять на рубли или потратить на <Link id="subscriptions">подписки</Link>,
          сервисы банка и предложения партнёров.
        </p>
        <p>Могу следить за балансом и напоминать вам, когда накопится нужное количество баллов.</p>
        <h3 className={`${s.title} ${s.question}`}>Когда вам напомнить?</h3>
      </div>
    ),
  },
  reminder,
];

const CONFIRMATION: ChatStep[] = [
  { kind: "remove", id: reminder.id, withNext: true },
  { kind: "user", text: reminder.items[0], time: "12:30", withNext: true },
  {
    kind: "assistant",
    thinking: "Создаю напоминание...",
    typingMs: 2000,
    content: (
      <>
        <h3 className={s.title}>Напоминание настроено</h3>
        <p>Как только накопится {threshold}, я напишу вам и предложу варианты, на что их потратить.</p>
      </>
    ),
  },
  {
    kind: "widget",
    content: (
      <ReminderCard
        title="Обмен баллов на рубли"
        subtitle={`${reminder.items[0]} · В этом чате`}
        detailTitle={`Напомню, когда накопится ${threshold}`}
        detail="Напишу в этот чат и предложу обменять баллы на рубли или потратить их на услуги."
      />
    ),
  },
  { kind: "actions" },
];

const SALARY_NOTICE: ChatStep[] = [
  {
    kind: "assistant",
    typingMs: 0,
    content: (
      <>
        <p className={s.p}>
          Кстати, заметил, что завтра зарплата, а на счёте не хватает <b>380 000 ₽</b>.
          Выплата от маркетплейса ожидается только в четверг.
        </p>
        <p>Я уже нашёл несколько способов выплатить зарплату вовремя.</p>
      </>
    ),
  },
  plan,
];

const SALARY_PLAN: ChatStep[] = [
  { kind: "remove", id: plan.id, withNext: true },
  { kind: "user", text: plan.items[0], time: "12:30", width: 336 },
  {
    kind: "assistant",
    thinking: "Считаю деньги...",
    content: (
      <>
        На счёте <b>860 000 ₽</b>, а во вторник на зарплату нужно <b>1 240 000 ₽</b>.
        Пополните счёт сегодня на <b>380 000 ₽</b>, чтобы выплатить зарплату вовремя.
      </>
    ),
  },
  { kind: "widget", content: <ForecastChart /> },
  {
    kind: "assistant",
    typingMs: 0,
    actions: true,
    content: "Выгоднее всего закрыть разрыв своими деньгами из другого банка.",
  },
  transferOptions,
];

/** Те же реплики остаются в ленте при показе формы, перевода и закрытии чата. */
export const THROUGH_FORECAST = [...OFFER, ...CONFIRMATION, ...SALARY_NOTICE, ...SALARY_PLAN];

/** Вторая часть начинается только после реального касания курсора.
 * Сам чат остаётся на месте, новая реплика замещает подсказки в той же ленте. */
function SuggestedReply({ active, group, offer, reply, startDelay, readMs, onDone }: {
  active: boolean;
  group: string;
  offer: ChatStep[];
  reply: ChatStep[];
  startDelay: number;
  readMs: number;
  onDone: () => void;
}) {
  const [shown, setShown] = useState(false);
  const ready = useLater(active && shown, readMs);
  const picked = useTapThen(active && ready, firstOption(group), group);
  return picked ? (
    <AssistantChat key="reply" history={offer} steps={reply} active={active} onDone={onDone} />
  ) : (
    <AssistantChat key="offer" steps={offer} active={active} startDelay={startDelay} onDone={() => setShown(true)} />
  );
}

export function PointsReminder({ active }: { active: boolean }) {
  const [confirmed, setConfirmed] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <>
      {!done && <span data-cue-busy="" hidden />}
      <SuggestedReply
        active={active}
        group={reminder.id}
        offer={OFFER}
        reply={CONFIRMATION}
        startDelay={150}
        readMs={2600}
        onDone={() => setConfirmed(true)}
      />
      <SuggestedReply
        active={active && confirmed}
        group={plan.id}
        offer={SALARY_NOTICE}
        reply={SALARY_PLAN}
        startDelay={1500}
        readMs={1450}
        onDone={() => setDone(true)}
      />
    </>
  );
}
