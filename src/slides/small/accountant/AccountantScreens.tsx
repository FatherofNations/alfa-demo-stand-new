"use client";

import { useEffect } from "react";
import type { SlideProps } from "@/scenarios";
import { personaVideo } from "@/lib/personaVideo";
import { Entrance } from "@/components/motion/Entrance";
import { Scroll, Zoom, useLater } from "@/components/motion/Camera";
import { useTapThen } from "@/components/TapCue/tapCue";
import { AssistantBar } from "@/components/assistant/AssistantBar";
import { ACCOUNTANT_SCROLL, AccountantDashboard } from "./AccountantDashboard";

/** Figma 6853:213016: дашборд ×1.437, привязан к правому верхнему углу (страница бывает шире 1600) */
const ROLE_FOCUS: [string, number] = ["100%", 0];
const ROLE_ZOOM = 1.437;

/** Дашборд бухгалтера после «Настраиваю главный экран…»: блоки подъезжают */
export function AccountantScreen() {
  return (
    <Entrance>
      <AccountantDashboard />
    </Entrance>
  );
}

/** Прокрутка дашборда вниз — виджеты сводки */
export function AccountantScroll({ active }: SlideProps) {
  const on = useLater(active, 250);
  return (
    <Scroll>
      <AccountantDashboard scrollY={on ? ACCOUNTANT_SCROLL : 0} />
    </Scroll>
  );
}

/**
 * Камера едет к кнопке роли, под ней открывается окно.
 * Сначала дашборд прокручивается наверх, и только потом приближается целиком: если делать
 * это одновременно, карточки едут под шапкой, которая лишь масштабируется, — вёрстка «плывёт».
 */
export function AccountantZoom({ active }: SlideProps) {
  // ролик смены персоны грузим заранее — к нажатию на «Предприниматель» первый кадр уже готов
  useEffect(() => void personaVideo(), []);
  const top = useLater(active, 150);
  // прокрутка (1.4 с, ease-in-out) к этому моменту почти закончилась
  const on = useLater(active, 1350);
  // камера почти доехала — розовый круг нажимает кнопку роли, и только тогда открывается окно
  const pressed = useTapThen(useLater(active, 2250), "[data-role-button]");
  return (
    <Scroll>
      <Zoom on={on} focus={ROLE_FOCUS} scale={ROLE_ZOOM} popover={pressed}>
        <AccountantDashboard scrollY={top ? 0 : ACCOUNTANT_SCROLL} rolePopover bar={false} />
      </Zoom>
      {/* в макете строка ассистента не приближается вместе с дашбордом */}
      <AssistantBar />
    </Scroll>
  );
}
