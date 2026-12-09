"use client";

import type { SlideProps } from "@/scenarios";
import { Entrance } from "@/components/motion/Entrance";
import { Scroll, Zoom, useLater } from "@/components/motion/Camera";
import { useTapThen } from "@/components/TapCue/tapCue";
import { AssistantBar } from "@/components/assistant/AssistantBar";
import { BOSS_FEED_SCROLL, BossDashboard } from "./BossDashboard";

/** Приближение к кнопке «Альфа-Босс» (кадр «36») */
/** правый край страницы — страница бывает шире 1600 */
const ROLE_FOCUS: [string, number] = ["100%", 36];
const ROLE_ZOOM = 2;

/** Главная «Альфа-Босс» после выбора персоны: блоки подъезжают */
export function BossScreen() {
  return (
    <Entrance>
      <BossDashboard />
    </Entrance>
  );
}

/** Прокрутка к ленте операций */
export function BossScroll({ active }: SlideProps) {
  const on = useLater(active, 250);
  return (
    <Scroll>
      <BossDashboard scrollY={on ? BOSS_FEED_SCROLL : 0} />
    </Scroll>
  );
}

/** Камера едет к переключателю «Альфа-Босс», открывается «Режим главной» */
export function BossZoom({ active }: SlideProps) {
  const on = useLater(active, 250);
  // камера почти доехала — розовый круг нажимает кнопку роли, и только тогда открывается окно
  const pressed = useTapThen(useLater(active, 1550), "[data-role-button]");
  return (
    <Scroll>
      <Zoom on={on} focus={ROLE_FOCUS} scale={ROLE_ZOOM} popover={pressed}>
        <BossDashboard scrollY={on ? 0 : BOSS_FEED_SCROLL} modePopover bar={false} />
      </Zoom>
      {/* в кадре «36» строка ассистента не приближается вместе с дашбордом */}
      <AssistantBar />
    </Scroll>
  );
}
