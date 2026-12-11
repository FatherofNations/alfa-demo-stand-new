"use client";

import { useState } from "react";
import type { SlideProps } from "@/scenarios";
import { AssistantChat, type ChatStep } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import { AccountsAnswer, KSB_ACCOUNTS_QUESTION } from "@/slides/large/chat/AccountsAnswer";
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
  { kind: "suggestions", items: ["Напомни позднее, когда депозит вернется", "Составь план размещения 18,5 млн ₽"] },
];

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

export function AccountsChat({ active }: SlideProps) {
  const [opened, setOpened] = useState(false);
  return (
    <AssistantRise active={active} from={<ExpertDashboard summary="deposit" view="banks" />} onOpened={() => setOpened(true)}>
      <AssistantShell threads={ACCOUNTS_THREADS} account={EXPERT_ACCOUNT} companyLogo="ksb-expert/company-marks" roleAvatar="ksb-expert/expert-avatar" className={s.accountsChat}>
        <AssistantChat steps={ACCOUNTS} active={opened} startDelay={150} />
      </AssistantShell>
    </AssistantRise>
  );
}

export function ExpertSalary({ active }: SlideProps) {
  return (
    <AssistantRise reverse active={active} from={<ExpertDashboard summary="salary" view="salary" />}>
      <AssistantShell threads={ACCOUNTS_THREADS} account={EXPERT_ACCOUNT} companyLogo="ksb-expert/company-marks" roleAvatar="ksb-expert/expert-avatar" className={s.accountsChat}>
        <AssistantChat history={ACCOUNTS} steps={[]} active={false} />
      </AssistantShell>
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
