"use client";

import { useState } from "react";
import type { SlideProps } from "@/scenarios";
import { AssistantChat } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { Entrance } from "@/components/motion/Entrance";
import { Scroll, useLater } from "@/components/motion/Camera";
import { useTapThen } from "@/components/TapCue/tapCue";
import { SALARY_HISTORY, SalaryThread } from "@/slides/small/assistant/BusinessScreens";
import { AFTER_TRANSFER } from "../benefits/exchange";
import { HOME_FEED_SCROLL, HOME_FUNDED, HomeDashboard } from "./HomeDashboard";
import s from "./HomeScreens.module.css";

/** Главная «Предприниматель» («Как менять баллы на рубли»): блоки подъезжают по очереди */
export function HomeScreen() {
  return (
    <Entrance>
      <HomeDashboard />
    </Entrance>
  );
}

/**
 * «Фантех в ленте», 1: ассистент с разбором зарплаты закрывается,
 * главная прокручивается к ленте операций, курсор нажимает логотип LAPA'S и открывает видеовизитку.
 */
export function FeedLapas({ active }: SlideProps) {
  const [closed, setClosed] = useState(false);
  // прокрутку начинаем, когда AssistantRise снял свои анимации (fill: both держит transform
  // контента — CSS-переход под ней не идёт, и страница прыгала)
  const scrolled = useLater(closed, 280);
  const ready = useLater(scrolled, 1500); // прокрутка Scroll длится 1,4 с
  const popped = useTapThen(active && ready, '[data-lapas="logo"]');
  return (
    <AssistantRise
      reverse
      active={active}
      onOpened={() => setClosed(true)}
      from={
        <div className={s.page} data-cue-busy={active && !popped ? "" : undefined}>
          <Scroll>
            <HomeDashboard
              balance={AFTER_TRANSFER}
              notice={HOME_FUNDED}
              scrollY={scrolled ? HOME_FEED_SCROLL : 0}
              feed="funded"
              overlay={popped ? "lapas" : undefined}
            />
          </Scroll>
        </div>
      }
    >
      <SalaryThread>
        <AssistantChat history={SALARY_HISTORY} steps={[]} active={false} />
      </SalaryThread>
    </AssistantRise>
  );
}

/**
 * «Фантех в ленте», 2: по нажатию «#1 товары для животных» карточка LAPA'S перетекает в лидерборд
 * категории на том же экране (Figma 6853:217002). Начинается с конечного кадра прошлого слайда.
 */
export function FeedRating({ active }: SlideProps) {
  const open = useLater(active, 120);
  return (
    <div className={s.page}>
      <HomeDashboard balance={AFTER_TRANSFER} notice={HOME_FUNDED} scrollY={HOME_FEED_SCROLL} feed="funded" overlay={open ? "rated" : "rating"} />
    </div>
  );
}
