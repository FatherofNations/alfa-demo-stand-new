"use client";

import { useState } from "react";
import type { SlideProps } from "@/scenarios";
import { AssistantChat, type ChatStep } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import { Link } from "@/components/assistant/messages";
import { HomeDashboard } from "@/slides/small/home/HomeDashboard";

/** «Как менять баллы на рубли», экран 5: с главной открывается Альфа-Интеллект, идёт диалог */

export const POINTS_THREADS = [{ title: "Обмен баллов", active: true }];

export const POINTS_STEPS: ChatStep[] = [
  { kind: "tag", text: "Сегодня" },
  {
    kind: "user",
    text: "У меня накопились баллы. Можно перевести их в рубли?",
    time: "12:30",
    width: 336,
  },
  {
    kind: "assistant",
    actions: true,
    content: (
      <>
        Да. В разделе <Link id="benefits">«Альфа-Выгодно»</Link> откройте «Обмен баллов» → «Получить рубли». Курс —{" "}
        <b>1 балл за 1 ₽</b>.<br />
        Для обмена нужно <b>от 3 000 баллов</b>
      </>
    ),
  },
];

export function PointsScreen({ active }: SlideProps) {
  const [opened, setOpened] = useState(false);
  return (
    <AssistantRise active={active} from={<HomeDashboard />} onOpened={() => setOpened(true)}>
      <AssistantShell threads={POINTS_THREADS}>
        <AssistantChat steps={POINTS_STEPS} active={opened} startDelay={150} />
      </AssistantShell>
    </AssistantRise>
  );
}
