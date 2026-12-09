"use client";

import { useState } from "react";
import type { SlideProps } from "@/scenarios";
import { AssistantChat } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import { Entrance } from "@/components/motion/Entrance";
import { Scroll, useLater } from "@/components/motion/Camera";
import { INVOICE_HISTORY, INVOICE_THREADS } from "@/slides/small/assistant/BusinessScreens";
import { HOME_FEED_SCROLL, HomeDashboard } from "./HomeDashboard";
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
 * «Фантех в ленте», 1: ассистент закрывается (тот же обратный переход, что у «Оплатить счёт»),
 * главная прокручивается к ленте операций, у строки LAPA'S всплывает карточка компании.
 */
export function FeedLapas({ active }: SlideProps) {
  const [closed, setClosed] = useState(false);
  const scrolled = useLater(closed, 150);
  const popped = useLater(closed, 1700);
  return (
    <AssistantRise
      reverse
      active={active}
      onOpened={() => setClosed(true)}
      from={
        <div className={s.page}>
          <Scroll>
            <HomeDashboard
              scrollY={scrolled ? HOME_FEED_SCROLL : 0}
              feed="lapas"
              overlay={popped ? "lapas" : undefined}
            />
          </Scroll>
        </div>
      }
    >
      <AssistantShell threads={INVOICE_THREADS}>
        <AssistantChat history={INVOICE_HISTORY} steps={[]} active={false} />
      </AssistantShell>
    </AssistantRise>
  );
}

/**
 * «Фантех в ленте», 2: по нажатию «#2 товары для животных» карточка LAPA'S перетекает в лидерборд
 * категории на том же экране (Figma 6853:217002). Начинается с конечного кадра прошлого слайда.
 */
export function FeedRating({ active }: SlideProps) {
  const open = useLater(active, 120);
  return (
    <div className={s.page}>
      <HomeDashboard scrollY={HOME_FEED_SCROLL} feed="lapas" overlay={open ? "rated" : "rating"} />
    </div>
  );
}

/** «Фантех в ленте», 3: итог в ленте */
export function FeedResult() {
  return (
    <div className={s.page}>
      <HomeDashboard scrollY={HOME_FEED_SCROLL} feed="result" />
    </div>
  );
}
