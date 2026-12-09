"use client";

import { useEffect, useState } from "react";
import type { SlideProps } from "@/scenarios";
import { AssistantChat, type ChatStep } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import { HOME_INVOICE, HOME_SALARY, HomeDashboard, type HomeNotice } from "@/slides/small/home/HomeDashboard";
import { SalaryChart } from "./SalaryChart";
import s from "./BusinessScreens.module.css";

/**
 * «Предложение о ЗП», «Пополнить счёт», «Оплатить счёт» (сценарий «Малый бизнес»).
 * Диалог тянется через несколько слайдов: каждый слайд показывает историю прошлых сразу
 * и доигрывает свои шаги (`history` + `steps` в AssistantChat).
 */

/* ---------- Выплата зарплаты ---------- */

export const SALARY_THREADS = [{ title: "Выплата зарплаты", active: true }, { title: "Обмен баллов" }];

/** Figma 6854:662670 (кадр 41): без вопроса — ассистент сам пишет о нехватке на зарплату, график */
const S11: ChatStep[] = [
  { kind: "tag", id: "salary-tag", text: "Сегодня" },
  {
    kind: "assistant",
    first: true,
    content: (
      <>
        Завтра зарплата. На счёте не хватает 380 000 ₽, а выплата маркетплейса ожидается в четверг. Есть план
        <br />
        На счёте 860 000 ₽, во вторник на зарплату нужно 1 240 000 ₽
      </>
    ),
  },
  { kind: "widget", content: <SalaryChart /> },
  { kind: "actions", id: "salary-actions" },
  {
    kind: "suggestions",
    id: "salary-suggestions",
    items: ["Перевести деньги из другого банка", "Воспользоваться овердрафтом", "Оформить кредит"],
  },
];

/** Диалог о зарплате целиком — для закрытия ассистента перед «Фантех в ленте» */
export const SALARY_HISTORY = S11;

const S12: ChatStep[] = [
  { kind: "remove", id: "salary-suggestions" },
  // лента уезжает вверх — тег даты уходит за край, как в макете
  { kind: "remove", id: "salary-tag" },
  { kind: "user", text: "Перевести деньги из другого банка", time: "12:30", width: 336 },
  { kind: "spacer", id: "money-gap", height: 26 },
  { kind: "placeholder", id: "money-window", label: "какое-то окно запроса денег", height: 163, typingMs: 900 },
];

const S13: ChatStep[] = [
  // окно запроса денег закрывается; пустой ряд под пузырём остаётся, как в макете
  { kind: "remove", id: "money-window" },
  {
    kind: "assistant",
    actions: true,
    typingMs: 1000,
    content: "380 000 ₽ поступили. Теперь на счёте 1 240 000 ₽. На завтрашнюю зарплату хватает",
  },
];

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

/* 11: главная, приходит уведомление о зарплате */
export function SalaryNotice({ active }: SlideProps) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const id = setTimeout(() => setShow(true), 650);
    return () => clearTimeout(id);
  }, [active]);
  return <NoticeDashboard notice={HOME_SALARY} show={show} />;
}

/* 12: открывается ассистент, разбор нехватки на зарплату */
export function SalaryChat({ active }: SlideProps) {
  const [opened, setOpened] = useState(false);
  return (
    <AssistantRise
      active={active}
      from={<NoticeDashboard notice={HOME_SALARY} show />}
      onOpened={() => setOpened(true)}
    >
      <AssistantShell threads={SALARY_THREADS}>
        <AssistantChat steps={S11} active={opened} startDelay={150} />
      </AssistantShell>
    </AssistantRise>
  );
}

/* 13: выбрали подсказку «Перевести деньги из другого банка» */
export const SalaryTransfer = ({ active }: SlideProps) => (
  <ChatSlide active={active} threads={SALARY_THREADS} history={S11} steps={S12} />
);

/* 14: деньги пришли */
export const SalaryDone = ({ active }: SlideProps) => (
  <ChatSlide active={active} threads={SALARY_THREADS} history={[...S11, ...S12]} steps={S13} />
);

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
        <AssistantChat history={[...S11, ...S12, ...S13]} steps={[]} active={false} />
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
