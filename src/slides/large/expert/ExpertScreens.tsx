"use client";

import { demoUser } from "@/lib/demoUser";
import { useState } from "react";
import type { SlideProps } from "@/scenarios";
import { AssistantChat, type ChatStep } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import { Entrance } from "@/components/motion/Entrance";
import {
  AccountsAnswer,
  KSB_ACCOUNTS_QUESTION,
  KSB_ACCOUNTS_SUGGESTION,
} from "@/slides/large/chat/AccountsAnswer";
import { RiskAnswer } from "@/slides/large/chat/RiskAnswer";
import { ExpertDashboard } from "./ExpertDashboard";

/**
 * «Крупный бизнес», главная «Финансовый эксперт» и чаты с ассистентом.
 * Переходы — как в «Малом бизнесе»: главная → ассистент поднимается (AssistantRise),
 * ассистент → главная — обратно.
 */

const EXPERT_ACCOUNT = {
  company: "Филиалы северо-запад",
  name: demoUser.surnameWithInitials,
  role: "Финансовый эксперт",
};

const ACCOUNTS_THREADS = [{ title: "Остатки на всех счетах", active: true }];
const RISK_THREADS = [{ title: "Риск по зарплате", active: true }];

const ACCOUNTS: ChatStep[] = [
  { kind: "tag", text: "Сегодня" },
  { kind: "user", text: KSB_ACCOUNTS_QUESTION, time: "12:30" },
  { kind: "assistant", content: <AccountsAnswer />, actions: true },
  { kind: "suggestions", items: [KSB_ACCOUNTS_SUGGESTION] },
];

const RISK: ChatStep[] = [
  { kind: "tag", text: "Сегодня" },
  { kind: "user", text: "Хватит ли денег на выплату зарплаты завтра?", time: "12:30" },
  { kind: "assistant", content: <RiskAnswer />, actions: true },
  { kind: "suggestions", items: ["Какие ещё поступления ожидаются?", "Какой остаток будет после выплаты?"] },
];

/** «Узнать сколько денег на счетах», 1: главная эксперта */
export function ExpertScreen() {
  return (
    <Entrance>
      <ExpertDashboard />
    </Entrance>
  );
}

/** «Узнать сколько денег на счетах», 2: ассистент отвечает таблицей остатков */
export function AccountsChat({ active }: SlideProps) {
  const [opened, setOpened] = useState(false);
  return (
    <AssistantRise active={active} from={<ExpertDashboard />} onOpened={() => setOpened(true)}>
      <AssistantShell threads={ACCOUNTS_THREADS} account={EXPERT_ACCOUNT} companyLogo="ksb-expert/company-marks">
        <AssistantChat steps={ACCOUNTS} active={opened} startDelay={150} />
      </AssistantShell>
    </AssistantRise>
  );
}

/** «Увидеть риск по зарплатному счёту», 1: ассистент закрывается, в сводке от ИИ — риск */
export function ExpertSalary({ active }: SlideProps) {
  return (
    <AssistantRise reverse active={active} from={<ExpertDashboard variant="salary" />}>
      <AssistantShell threads={ACCOUNTS_THREADS} account={EXPERT_ACCOUNT} companyLogo="ksb-expert/company-marks">
        <AssistantChat history={ACCOUNTS} steps={[]} active={false} />
      </AssistantShell>
    </AssistantRise>
  );
}

/** «Увидеть риск по зарплатному счёту», 2: разбор в чате */
export function RiskChat({ active }: SlideProps) {
  const [opened, setOpened] = useState(false);
  return (
    <AssistantRise
      active={active}
      from={<ExpertDashboard variant="salary" />}
      onOpened={() => setOpened(true)}
    >
      <AssistantShell threads={RISK_THREADS} account={EXPERT_ACCOUNT} companyLogo="ksb-expert/company-marks" scrollMessages>
        <AssistantChat steps={RISK} active={opened} startDelay={150} />
      </AssistantShell>
    </AssistantRise>
  );
}
