"use client";

import { useEffect, useState } from "react";
import type { SlideProps } from "@/scenarios";
import { AssistantChat, type ChatStep } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import { HOME_INVOICE, HOME_SALARY, HomeDashboard, type HomeNotice } from "@/slides/small/home/HomeDashboard";
import { ChatWizard, wizardShell, type WizardStep } from "@/components/assistant/ChatWizard";
import { useLater } from "@/components/motion/Camera";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { ForecastChart } from "./ForecastChart";
import s from "./BusinessScreens.module.css";

/**
 * «Предложение о ЗП», «Пополнить счёт», «Оплатить счёт» (сценарий «Малый бизнес»).
 * Диалог тянется через несколько слайдов: каждый слайд показывает историю прошлых сразу
 * и доигрывает свои шаги (`history` + `steps` в AssistantChat).
 */

/* ---------- Выплата зарплаты (Figma, секция 7417:223619: кадры 20 → 93 → 95–97 → 103 → 104) ---------- */

export const SALARY_THREADS = [{ title: "Выплата зарплаты", active: true }, { title: "Обмен баллов" }];

/** 20 (6854:662670): вопрос из уведомления — разбор нехватки, прогноз остатка и способы закрыть разрыв */
const SALARY_ASK: ChatStep[] = [
  { kind: "tag", id: "salary-tag", text: "Сегодня" },
  { kind: "user", text: "Составь план, чтобы завтра выплатить зарплату вовремя", time: "12:30", width: 336 },
  {
    kind: "assistant",
    first: true,
    // пока «думает» — логотип-петля с подписью, как «Считаю баллы...» в «Альфа-Выгодно»
    thinking: "Считаю деньги...",
    content: (
      <>
        Завтра зарплата. На счёте не хватает <b>380 000 ₽</b>, а выплата маркетплейса ожидается в четверг. На счёте{" "}
        <b>860 000 ₽</b>, во вторник на зарплату нужно <b>1 240 000 ₽</b>
      </>
    ),
  },
  { kind: "widget", content: <ForecastChart /> },
  {
    kind: "assistant",
    typingMs: 0,
    actions: true,
    content: "Закрыть разрыв можно тремя способами. Выгоднее всего — свои деньги из другого банка.",
  },
  {
    kind: "suggestions",
    id: "salary-suggestions",
    // в макете — две подсказки (третья не помещается и не нарисована)
    items: ["Перевести деньги из другого банка", "Воспользоваться овердрафтом"],
  },
];

/** 93 (7361:175495): выбрали «Перевести деньги из другого банка» — затем поле вырастает в форму */
const SALARY_PICK: ChatStep[] = [
  { kind: "remove", id: "salary-suggestions" },
  { kind: "user", text: "Перевести деньги из другого банка", time: "12:30", width: 336 },
];

/** 95–97: форма перевода — банк, счёт, сумма */
const TRANSFER: WizardStep[] = [
  {
    label: "Выберите банк",
    title: "Выберите из какого банка переведём средства",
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
    title: "С какого счёта перевести средства?",
    options: [
      { label: "Счёт ••9090 — 1 340 005,10 ₽" },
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
    options: [{ label: "Да, перевести сразу 380 000 ₽" }, { label: "Нет, перевести только часть" }],
    pick: 0,
    submit: "Отправить",
    placeholder: "Укажите другой размер перевода",
  },
];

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
        Счёт ••9090 — 1 340 005,10 ₽
        <br />
        <br />
        Сумма перевода
        <br />
        380 000 ₽
      </>
    ),
  },
  {
    kind: "assistant",
    thinking: "Думаю...",
    typingMs: 1800,
    actions: true,
    content: "Поступило 380 000 ₽ из Альфа-Банк. На зарплату во вторник теперь хватает!",
  },
];

/** Диалог о зарплате целиком — для закрытия ассистента перед «Фантех в ленте» */
export const SALARY_HISTORY = [...SALARY_ASK, ...SALARY_PICK, ...SALARY_DONE];

/* ---------- Оплата счёта ---------- */

export const INVOICE_THREADS = [
  { title: "Оплата счёта", active: true },
  { title: "Выплата зарплаты" },
  { title: "Обмен баллов" },
];

const DETAIL = "какая-то деталка платежа";

const S15: ChatStep[] = [
  { kind: "assistant", first: true, content: "На почту пришёл счёт за печать упаковки:" },
  { kind: "placeholder", label: DETAIL, height: 227 },
  { kind: "assistant", typingMs: 700, content: "Проверил получателя и срок оплаты" },
  { kind: "placeholder", label: DETAIL, height: 227 },
  { kind: "actions", id: "invoice-actions-1" },
];

const S16: ChatStep[] = [
  { kind: "remove", id: "invoice-actions-1" },
  { kind: "assistant", typingMs: 900, content: "Денег на счёте хватает, можно оплатить сразу." },
  { kind: "placeholder", label: DETAIL, height: 227 },
  { kind: "actions", id: "invoice-actions-2" },
];

const S17: ChatStep[] = [
  { kind: "remove", id: "invoice-actions-2" },
  {
    kind: "assistant",
    typingMs: 900,
    content: "Готово, оплатил. Квитанция — в истории платежей. Что сделано на этой неделе:",
  },
  { kind: "placeholder", label: "какое-то саммари за неделю", height: 227 },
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
      <HomeDashboard notice={notice} />
    </div>
  );
}

/* 20: из уведомления «Узнать детали» открывается ассистент — разбор нехватки на зарплату */
export function SalaryChat({ active }: SlideProps) {
  const [opened, setOpened] = useState(false);
  return (
    <AssistantRise
      active={active}
      from={<NoticeDashboard notice={HOME_SALARY} show />}
      onOpened={() => setOpened(true)}
    >
      <AssistantShell threads={SALARY_THREADS}>
        <AssistantChat steps={SALARY_ASK} active={opened} startDelay={150} />
      </AssistantShell>
    </AssistantRise>
  );
}

/* 93 → 95: выбрали подсказку — вопрос уходит в ленту, поле вырастает в форму, шаг 1 «Выберите банк» */
export function SalaryTransfer({ active }: SlideProps) {
  const [asked, setAsked] = useState(false);
  return (
    <AssistantShell
      threads={SALARY_THREADS}
      className={asked ? wizardShell(TRANSFER[0]) : undefined}
      footer={<ChatWizard steps={TRANSFER} state={asked ? "open" : "closed"} step={0} picked={false} />}
    >
      <AssistantChat history={SALARY_ASK} steps={SALARY_PICK} active={active} startDelay={300} onDone={() => setAsked(true)} />
    </AssistantShell>
  );
}

/** 95 → 97: форма заполняется сама, без курсора — выбор проявляется, шаги сменяются */
export function SalarySteps({ active, onDone }: SlideProps) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState(false);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    if (!active) return;
    if (reducedMotion()) {
      const id = setTimeout(() => {
        setStep(2);
        setPicked(true);
        onDone();
      }, 600);
      return () => clearTimeout(id);
    }
    const turn = (to: number) => () => {
      setStep(to);
      setPicked(false);
    };
    const pick = () => setPicked(true);
    // выбор — время его увидеть; новый шаг — время прочитать вопрос
    const plan: [number, () => void][] = [
      [600, pick],
      [1600, turn(1)],
      [2700, pick],
      [3700, turn(2)],
      [4800, pick],
      [5800, () => setBusy(false)],
      [5900, onDone],
    ];
    const ids = plan.map(([t, fn]) => setTimeout(fn, t));
    return () => ids.forEach(clearTimeout);
  }, [active, onDone]);
  return (
    <AssistantShell
      threads={SALARY_THREADS}
      className={wizardShell(TRANSFER[step])}
      footer={
        <>
          {/* пока форма заполняется, слайд занят — «Далее» ждёт */}
          {active && busy && <span data-cue-busy="" hidden />}
          <ChatWizard steps={TRANSFER} state="open" step={step} picked={picked} />
        </>
      }
    >
      <AssistantChat history={[...SALARY_ASK, ...SALARY_PICK]} steps={[]} active={false} />
    </AssistantShell>
  );
}

/* 103 → 104: форма складывается в поле, ответы уходят в ленту, «Думаю...» — деньги поступили */
export function SalaryDone({ active }: SlideProps) {
  const closing = useLater(active, 60);
  return (
    <AssistantShell
      threads={SALARY_THREADS}
      className={closing ? undefined : wizardShell(TRANSFER[2])}
      footer={<ChatWizard steps={TRANSFER} state={closing ? "closing" : "open"} step={2} picked />}
    >
      <AssistantChat history={[...SALARY_ASK, ...SALARY_PICK]} steps={SALARY_DONE} active={active} startDelay={520} />
    </AssistantShell>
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
      <AssistantShell threads={SALARY_THREADS}>
        <AssistantChat history={SALARY_HISTORY} steps={[]} active={false} />
      </AssistantShell>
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
