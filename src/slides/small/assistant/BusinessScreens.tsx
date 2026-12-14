"use client";

import { useState, type ComponentProps } from "react";
import type { SlideProps } from "@/scenarios";
import { AssistantChat, type ChatStep } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import { HOME_INVOICE, HOME_SALARY, HomeDashboard, type HomeNotice } from "@/slides/small/home/HomeDashboard";
import { ChatWizard, useWizardPlayback, wizardShell, type WizardStep } from "@/components/assistant/ChatWizard";
import { useLater } from "@/components/motion/Camera";
import { useTapThen } from "@/components/TapCue/tapCue";
import { demoCalendar } from "@/lib/demoCalendar";
import { AFTER_EXCHANGE, AFTER_TRANSFER, SALARY_TRANSFER } from "../benefits/exchange";
import { PointsReminder, THROUGH_FORECAST, transferOptions } from "./PointsReminder";
import s from "./BusinessScreens.module.css";

/**
 * «Предложение о ЗП», «Пополнить счёт», «Оплатить счёт» (сценарий «Малый бизнес»).
 * Диалог тянется через несколько слайдов: каждый слайд показывает историю прошлых сразу
 * и доигрывает свои шаги (`history` + `steps` в AssistantChat).
 */

/* ---------- Выплата зарплаты (Figma, секция 7417:223619: кадры 20 → 93 → 95–97 → 103 → 104) ---------- */

const SALARY_THREADS = [{ title: "Напоминание о баллах", active: true }, { title: "Обмен баллов" }];

/** От напоминания до закрытия — один и тот же диалог и отступы ленты. */
type SalaryThreadProps = Pick<ComponentProps<typeof AssistantShell>, "className" | "children" | "footer">;

export function SalaryThread({ className = "", children, footer }: SalaryThreadProps) {
  return (
    <AssistantShell threads={SALARY_THREADS} className={`${s.salary} ${className}`} scrollMessages footer={footer}>
      {children}
    </AssistantShell>
  );
}

/** 93 (7361:175495): выбрали «Перевести деньги из другого банка» — затем поле вырастает в форму */
const SALARY_PICK: ChatStep[] = [
  { kind: "remove", id: transferOptions.id, withNext: true },
  { kind: "user", text: transferOptions.items[0], time: "12:30", width: 336 },
];

/** 95–97: форма перевода — банк, счёт, сумма */
const debitAccount = "Счёт ••9090 — 1 340 005,10 ₽";
const TRANSFER: WizardStep[] = [
  {
    label: "Выберите банк",
    title: "Выберите из какого банка переведём средства",
    options: [
      { label: "Альфа-Банк", icon: "/assets/salary/bank-alfa.png" },
      { label: "Банк ВТБ", icon: "/assets/salary/bank-vtb.png" },
      { label: "Совкомбанк", icon: "/assets/salary/bank-sovcom.png" },
    ],
    pick: 0,
    submit: "Далее",
  },
  {
    label: "Выберите счёт",
    back: true,
    title: "С какого счёта перевести средства?",
    options: [
      { label: debitAccount },
      { label: "Счёт ••4723 — 405 550,25 ₽" },
      { label: "Счёт ••5678 — 540 500,38 ₽" },
    ],
    pick: 0,
    submit: "Далее",
  },
  {
    label: "Сумма перевода",
    radio: true,
    title: "Перевести всю сумму сразу?",
    options: [{ label: `Да, перевести сразу ${SALARY_TRANSFER}` }, { label: "Нет, перевести только часть" }],
    pick: 0,
    submit: "Отправить",
    placeholder: "Укажите другой размер перевода",
  },
];

const BEFORE_TRANSFER = [...THROUGH_FORECAST, ...SALARY_PICK];

/** 103 → 104: ответы формы одним сообщением, «Думаю...» и деньги пришли */
const SALARY_DONE: ChatStep[] = [
  {
    kind: "user",
    time: "12:30",
    text: (
      <>
        Банк
        <br />
        Альфа-Банк
        <br />
        <br />
        Счёт списания
        <br />
        {debitAccount}
        <br />
        <br />
        Сумма перевода
        <br />
        {SALARY_TRANSFER}
      </>
    ),
  },
  {
    kind: "assistant",
    thinking: "Думаю...",
    typingMs: 1800,
    actions: true,
    content: `Поступило ${SALARY_TRANSFER} из Альфа-Банка. Теперь на счёте ${AFTER_TRANSFER.rubles}. На зарплату ${demoCalendar.payday} хватает!`,
  },
];

/** Диалог о зарплате целиком — для закрытия ассистента перед «Фантех в ленте» */
export const SALARY_HISTORY = [...BEFORE_TRANSFER, ...SALARY_DONE];

/* ---------- Оплата счёта ---------- */

export const INVOICE_THREADS = [
  { title: "Оплата счёта", active: true },
  { title: "Выплата зарплаты" },
  { title: "Обмен баллов" },
];

const DETAIL = "какая-то деталка платежа";

const S15: ChatStep[] = [
  { kind: "assistant", first: true, content: "На почту пришёл счёт за печать упаковки:" },
  { kind: "placeholder", label: DETAIL, height: 227 },
  { kind: "assistant", typingMs: 700, content: "Проверил получателя и срок оплаты" },
  { kind: "placeholder", label: DETAIL, height: 227 },
  { kind: "actions", id: "invoice-actions-1" },
];

const S16: ChatStep[] = [
  { kind: "remove", id: "invoice-actions-1" },
  { kind: "assistant", typingMs: 900, content: "Денег на счёте хватает, можно оплатить сразу." },
  { kind: "placeholder", label: DETAIL, height: 227 },
  { kind: "actions", id: "invoice-actions-2" },
];

const S17: ChatStep[] = [
  { kind: "remove", id: "invoice-actions-2" },
  {
    kind: "assistant",
    typingMs: 900,
    content: "Готово, оплатил. Квитанция — в истории платежей. Что сделано на этой неделе:",
  },
  { kind: "placeholder", label: "какое-то саммари за неделю", height: 227 },
  { kind: "actions", id: "invoice-actions-3" },
];

/** Слайд, где диалог продолжается: история прошлых слайдов + свои шаги после фейда */
function ChatSlide({
  active,
  threads,
  history,
  steps,
}: {
  active: boolean;
  threads: { title: string; active?: boolean }[];
  history: ChatStep[];
  steps: ChatStep[];
}) {
  return (
    <div className={s.page}>
      <AssistantShell threads={threads}>
        <AssistantChat history={history} steps={steps} active={active} startDelay={500} />
      </AssistantShell>
    </div>
  );
}

/** Главная с уведомлением: уведомление «приходит» после входа на слайд */
function NoticeDashboard({ notice, show }: { notice: HomeNotice; show: boolean }) {
  return (
    <div className={s.notice} data-show={show || undefined}>
      <HomeDashboard notice={notice} balance={AFTER_EXCHANGE} />
    </div>
  );
}

/* «Настроить напоминание» открывает чат один раз, до самого конца перевода. */
export function SalaryChat({ active }: SlideProps) {
  const [opened, setOpened] = useState(false);
  return (
    <AssistantRise
      active={active}
      from={<HomeDashboard notice={HOME_SALARY} balance={AFTER_EXCHANGE} />}
      onOpened={() => setOpened(true)}
    >
      <SalaryThread>
        <PointsReminder active={active && opened} />
      </SalaryThread>
    </AssistantRise>
  );
}

/* 93 → 95: выбрали подсказку — вопрос уходит в ленту, поле вырастает в форму, шаг 1 «Выберите банк» */
export function SalaryTransfer({ active }: SlideProps) {
  const [asked, setAsked] = useState(false);
  return (
    <SalaryThread
      className={asked ? wizardShell(TRANSFER[0]) : undefined}
      footer={
        <>
          {active && !asked && <span data-cue-busy="" hidden />}
          <ChatWizard steps={TRANSFER} state={asked ? "open" : "closed"} step={0} picked={false} />
        </>
      }
    >
      <AssistantChat history={THROUGH_FORECAST} steps={SALARY_PICK} active={active} startDelay={300} onDone={() => setAsked(true)} />
    </SalaryThread>
  );
}

/** 95 → 97: форма заполняется сама до выбора суммы включительно. */
export function SalarySteps({ active }: SlideProps) {
  const { step, picked, ready } = useWizardPlayback(active, TRANSFER);
  return (
    <SalaryThread
      className={wizardShell(TRANSFER[step])}
      footer={
        <>
          {/* пока форма заполняется, слайд занят — «Далее» ждёт */}
          {active && !ready && <span data-cue-busy="" hidden />}
          <ChatWizard steps={TRANSFER} state="open" step={step} picked={picked} continued={step === 0 ? "question" : undefined} />
        </>
      }
    >
      <AssistantChat history={BEFORE_TRANSFER} steps={[]} active={false} />
    </SalaryThread>
  );
}

/* 103 → 104: только после нажатия курсором форма складывается, а ответы уходят в ленту. */
export function SalaryDone({ active }: SlideProps) {
  const ready = useLater(active, 120);
  const sent = useTapThen(active && ready, "[data-wizard-next]");
  const last = TRANSFER.length - 1;
  return (
    <SalaryThread
      className={sent ? undefined : wizardShell(TRANSFER[last])}
      footer={
        <>
          {active && !sent && <span data-cue-busy="" hidden />}
          <ChatWizard steps={TRANSFER} state={sent ? "closing" : "open"} step={last} picked continued="selection" />
        </>
      }
    >
      <AssistantChat history={BEFORE_TRANSFER} steps={SALARY_DONE} active={active && sent} startDelay={520} />
    </SalaryThread>
  );
}

/* 15: ассистент закрывается, на главной — уведомление о счёте */
export function InvoiceNotice({ active }: SlideProps) {
  const [show, setShow] = useState(false);
  return (
    <AssistantRise
      reverse
      active={active}
      from={<NoticeDashboard notice={HOME_INVOICE} show={show} />}
      onOpened={() => setShow(true)}
    >
      <SalaryThread>
        <AssistantChat history={SALARY_HISTORY} steps={[]} active={false} />
      </SalaryThread>
    </AssistantRise>
  );
}

/* 16: ассистент открывается со счётом */
export function InvoiceChat({ active }: SlideProps) {
  const [opened, setOpened] = useState(false);
  return (
    <AssistantRise
      active={active}
      from={<NoticeDashboard notice={HOME_INVOICE} show />}
      onOpened={() => setOpened(true)}
    >
      <AssistantShell threads={INVOICE_THREADS}>
        <AssistantChat steps={S15} active={opened} startDelay={150} />
      </AssistantShell>
    </AssistantRise>
  );
}

/** Весь диалог о счёте — для обратного перехода к главной («Фантех в ленте») */
export const INVOICE_HISTORY: ChatStep[] = [...S15, ...S16, ...S17];

/* 17: денег хватает */
export const InvoiceCheck = ({ active }: SlideProps) => (
  <ChatSlide active={active} threads={INVOICE_THREADS} history={S15} steps={S16} />
);

/* 18: оплачено, итог недели */
export const InvoicePaid = ({ active }: SlideProps) => (
  <ChatSlide active={active} threads={INVOICE_THREADS} history={[...S15, ...S16]} steps={S17} />
);
