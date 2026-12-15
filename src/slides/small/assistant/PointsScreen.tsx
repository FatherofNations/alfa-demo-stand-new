"use client";

import { useState } from "react";
import type { SlideProps } from "@/scenarios";
import { AssistantChat, type ChatStep } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import { Link } from "@/components/assistant/messages";
import { HomeDashboard } from "@/slides/small/home/HomeDashboard";
import { asset } from "@/lib/basePath";
import s from "./PointsScreen.module.css";

/** «Как менять баллы на рубли»: с главной открывается Альфа-Интеллект, идёт диалог (Figma 55–56) */

export const POINTS_THREADS = [{ title: "Обмен баллов", active: true }];

const icon = (name: string) => (
  // eslint-disable-next-line @next/next/no-img-element -- локальный SVG
  <img src={asset(`/svg/assistant/${name}.svg`)} alt="" width={24} height={24} draggable={false} />
);

/** Быстрые ссылки в ответах про обмен и напоминание. */
export function PointsLinks({ title, links, more }: { title: string; links: string[]; more?: number }) {
  return (
    <>
      <h3 className={s.title}>{title}</h3>
      <div className={s.buttons}>
        {links.map((link) => (
          <span key={link} className={s.button}>
            {icon("points-a")}
            <span>{link}</span>
            {icon("arrow-up-right")}
          </span>
        ))}
        {more && (
          <span className={`${s.button} ${s.more}`}>
            <span>Ещё {more}</span>
            {icon("chevron-down")}
          </span>
        )}
      </div>
      <hr className={s.divider} />
    </>
  );
}

/** Ответ про баллы (Figma 6947:121217, кадр 56): кнопки разделов, разделитель, объяснение */
const POINTS_ANSWER = (
  <div className={s.answer}>
    <PointsLinks
      title="Это может пригодиться:"
      links={["Получить рубли за баллы", "Обменять баллы на услуги банка"]}
      more={4}
    />
    <h3 className={`${s.title} ${s.second}`}>Обмен баллов на рубли</h3>
    <p className={s.p}>
      Да, накопленные баллы можно обменять на рубли по курсу 1 балл = 1 рубль. Для этого перейдите в раздел{" "}
      <Link id="benefits">Получить рубли за баллы</Link> → Обмен баллов → Получить рубли.
    </p>
    <p>Обратите внимание: суммы, полученные от обмена, считаются доходом и подлежат налогообложению.</p>
  </div>
);

/** Кадры 55 → 56: вопрос, «Считаю баллы...», ответ — лента мягко поднимается */
export const POINTS_STEPS: ChatStep[] = [
  { kind: "tag", text: "Сегодня" },
  {
    kind: "user",
    text: <>У меня накопились баллы,<br />давай переведём их в рубли</>,
    time: "12:30",
    width: 336,
  },
  { kind: "assistant", actions: true, thinking: "Считаю баллы...", typingMs: 1700, content: POINTS_ANSWER },
  {
    kind: "suggestions",
    withAnswer: true,
    items: ["Как обменять баллы на предложения партнёров?", "Сколько баллов я могу обменять?", "Когда рубли поступят на счёт?"],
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
