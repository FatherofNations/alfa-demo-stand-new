"use client";

import { useEffect, useState } from "react";
import type { SlideProps } from "@/scenarios";
import { Entrance } from "@/components/motion/Entrance";
import { Scroll, Zoom, useLater } from "@/components/motion/Camera";
import { playTapChain } from "@/components/TapCue/tapChain";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { AssistantBar } from "@/components/assistant/AssistantBar";
import { expertVideo } from "@/lib/personaVideo";
import { BOSS_FEED_SCROLL, BossDashboard } from "./BossDashboard";

/** Figma 6853:229026: шапка ×2, привязана к правому верхнему углу (страница бывает шире 1600) */
const ROLE_FOCUS: [string, number] = ["100%", 0];
const ROLE_ZOOM = 2;

/** Элементы активного слайда по селектору — для цепочки кликов */
const finder = () => {
  const slide = document.querySelector('[aria-roledescription="слайд"][data-active]');
  return (selector: string) => (slide ? [...slide.querySelectorAll<HTMLElement>(selector)] : []);
};

/** Дашборд Альфа-Босса после «Настраиваю главный экран…»: блоки подъезжают */
export function BossScreen() {
  return (
    <Entrance>
      <BossDashboard />
    </Entrance>
  );
}

/**
 * Как у бухгалтера МСБ: дашборд прокручивается вниз — видна «Сводка» и лента операций,
 * затем курсор, не исчезая, жмёт вкладку «Остатки по компаниям»; наполнение плавно сменяется.
 */
export function BossScroll({ active }: SlideProps) {
  const on = useLater(active, 250);
  // прокрутка (1.4 с) закончилась — курсор идёт к вкладке
  const go = useLater(active, 1800);
  const [balances, setBalances] = useState(false);
  useEffect(() => {
    if (!go) return;
    if (reducedMotion()) {
      const id = setTimeout(() => setBalances(true));
      return () => clearTimeout(id);
    }
    const find = finder();
    const abort = new AbortController();
    void playTapChain([{ targets: () => find("[data-boss-balances]"), onPress: () => setBalances(true) }], abort.signal);
    return () => abort.abort();
  }, [go]);
  return (
    <Scroll>
      <BossDashboard scrollY={on ? BOSS_FEED_SCROLL : 0} balances={balances} />
    </Scroll>
  );
}

/**
 * Как у бухгалтера МСБ: сначала дашборд прокручивается наверх (вкладка остаётся та же),
 * и только потом камера приближает шапку — иначе карточки едут под масштабируемой шапкой.
 * Дальше один курсор, не исчезая: жмёт «Альфа-Босс» → открывается «Режим главной» →
 * курсор подлетает к «Финансовый эксперт», жмёт — и слайд сам уходит в смену персоны.
 */
export function BossZoom({ active, onDone }: SlideProps) {
  // ролик смены персоны начинает грузиться заранее — к нажатию «Финансовый эксперт» он готов
  useEffect(() => void expertVideo(), []);
  const top = useLater(active, 150);
  // прокрутка (1.4 с, ease-in-out) к этому моменту почти закончилась
  const on = useLater(active, 1350);
  // камера почти доехала — курсор начинает подлёт к кнопке роли
  const go = useLater(active, 1900);
  const [pressed, setPressed] = useState(false);
  useEffect(() => {
    if (!go) return;
    if (reducedMotion()) {
      const id = setTimeout(() => {
        setPressed(true);
        onDone();
      }, 600);
      return () => clearTimeout(id);
    }
    const find = finder();
    const abort = new AbortController();
    void playTapChain(
      [
        { targets: () => find("[data-role-button]"), onPress: () => setPressed(true) },
        { targets: () => find('[data-mode="expert"]') },
      ],
      abort.signal,
    ).then(() => {
      if (!abort.signal.aborted) onDone();
    });
    return () => abort.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- запускаем цепочку один раз за показ
  }, [go]);
  return (
    <Scroll>
      <Zoom on={on} focus={ROLE_FOCUS} scale={ROLE_ZOOM} popover={pressed}>
        <BossDashboard scrollY={top ? 0 : BOSS_FEED_SCROLL} balances modePopover bar={false} />
      </Zoom>
      {/* как у МСБ: строка ассистента не приближается вместе с дашбордом */}
      <AssistantBar />
    </Scroll>
  );
}
