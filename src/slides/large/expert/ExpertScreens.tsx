"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import type { SlideProps } from "@/scenarios";
import { AssistantChat, type ChatStep } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import { ChatWizard, useWizardPlayback, wizardShell } from "@/components/assistant/ChatWizard";
import { useLater } from "@/components/motion/Camera";
import { AccountsAnswer, KSB_ACCOUNTS_QUESTION } from "@/slides/large/chat/AccountsAnswer";
import { REMINDER_REQUEST, REMINDER_RESULT, REMINDER_STEPS, REMINDER_SUGGESTION } from "@/slides/large/chat/DepositReminder";
import { RiskAnswer } from "@/slides/large/chat/RiskAnswer";
import { DepositChatDone } from "./Balances";
import { ExpertDashboard } from "./ExpertDashboard";
import s from "./ExpertScreens.module.css";

const EXPERT_ACCOUNT = {
  company: "Филиалы северо-запад",
  name: "Высоцкий В.В.",
  role: "Финансовый эксперт",
};

const ACCOUNTS_THREADS = [{ title: "Платёж по кредиту", active: true }];
const RISK_THREADS = [{ title: "Риск по зарплате", active: true }];

const ACCOUNTS: ChatStep[] = [
  { kind: "tag", text: "Сегодня" },
  { kind: "user", text: KSB_ACCOUNTS_QUESTION, time: "12:30", width: 336 },
  { kind: "assistant", content: <AccountsAnswer />, actions: true },
  { kind: "suggestions", id: "forecast-suggestions", items: [REMINDER_SUGGESTION, "Составь план размещения 18,5 млн ₽"] },
];

const AFTER_REQUEST = [...ACCOUNTS, ...REMINDER_REQUEST];
const REMINDER_CLOSE_DELAY = 60;

const RISK: ChatStep[] = [
  { kind: "tag", text: "Сегодня" },
  { kind: "user", text: "Хватит ли денег на выплату зарплаты завтра?", time: "12:30" },
  { kind: "assistant", content: <RiskAnswer />, actions: true },
  { kind: "suggestions", items: ["Какие ещё поступления ожидаются?", "Какой остаток будет после выплаты?"] },
];

/** «Прогноз» (Figma 7278:467347): чат с выпиской закрывается — на дашборде сводка ИИ про депозит */
export function ExpertDeposit({ active }: SlideProps) {
  return (
    <AssistantRise reverse active={active} from={<ExpertDashboard summary="deposit" view="banks" />}>
      <DepositChatDone />
    </AssistantRise>
  );
}

function ForecastThread({ children, wizard }: {
  children: ReactNode;
  wizard?: Omit<ComponentProps<typeof ChatWizard>, "steps">;
}) {
  const inset = wizard?.state === "open"
    ? wizardShell(REMINDER_STEPS[wizard.step])
    : wizard?.state === "closing" ? s.reminderInset : s.accountsInset;
  return (
    <AssistantShell
      threads={ACCOUNTS_THREADS}
      account={EXPERT_ACCOUNT}
      companyLogo="branches"
      roleAvatar="ksb-expert/expert-avatar"
      className={`${s.accountsChat} ${inset}`}
      scrollMessages
      footer={wizard && <ChatWizard steps={REMINDER_STEPS} {...wizard} />}
    >
      {children}
    </AssistantShell>
  );
}

export function AccountsChat({ active }: SlideProps) {
  const [opened, setOpened] = useState(false);
  const [answered, setAnswered] = useState(false);
  return (
    <AssistantRise active={active} from={<ExpertDashboard summary="deposit" view="banks" />} onOpened={() => setOpened(true)}>
      <ForecastThread>
        {active && !answered && <span data-cue-busy="" hidden />}
        <AssistantChat steps={ACCOUNTS} active={active && opened} startDelay={150} onDone={() => setAnswered(true)} />
      </ForecastThread>
    </AssistantRise>
  );
}

/** Подсказка становится сообщением. После раскрытия формы выбираем задачу, срок и канал. */
export function ReminderSetup({ active }: SlideProps) {
  const [asked, setAsked] = useState(false);
  const { step, picked, ready } = useWizardPlayback(active && asked, REMINDER_STEPS, true);
  return (
    <ForecastThread wizard={{ state: asked ? "open" : "closed", step, picked }}>
      {active && !ready && <span data-cue-busy="" hidden />}
      <AssistantChat history={ACCOUNTS} steps={REMINDER_REQUEST} active={active} startDelay={180} onDone={() => setAsked(true)} />
    </ForecastThread>
  );
}

/** После клика по «Создать напоминание» возвращаем поле ввода и остаёмся на карточке. */
export function ReminderReady({ active }: SlideProps) {
  const closing = useLater(active, REMINDER_CLOSE_DELAY);
  const [done, setDone] = useState(false);
  return (
    <ForecastThread wizard={{ state: closing ? "closing" : "open", step: REMINDER_STEPS.length - 1, picked: true, continued: "selection" }}>
      {active && !done && <span data-cue-busy="" hidden />}
      <AssistantChat
        history={AFTER_REQUEST}
        steps={REMINDER_RESULT}
        active={active}
        startDelay={REMINDER_CLOSE_DELAY}
        onDone={() => setDone(true)}
      />
    </ForecastThread>
  );
}

export function ExpertSalary({ active }: SlideProps) {
  return (
    <AssistantRise reverse active={active} from={<ExpertDashboard summary="salary" view="salary" />}>
      <ForecastThread>
        <AssistantChat history={ACCOUNTS} steps={[]} active={false} />
      </ForecastThread>
    </AssistantRise>
  );
}

export function RiskChat({ active }: SlideProps) {
  const [opened, setOpened] = useState(false);
  return (
    <AssistantRise active={active} from={<ExpertDashboard summary="salary" view="salary" />} onOpened={() => setOpened(true)}>
      <AssistantShell
        threads={RISK_THREADS}
        account={EXPERT_ACCOUNT}
        companyLogo="ksb-expert/risk-company"
        roleAvatar="ksb-expert/risk-avatar"
        className={s.riskChat}
        scrollMessages
      >
        <AssistantChat steps={RISK} active={opened} startDelay={150} />
      </AssistantShell>
    </AssistantRise>
  );
}
