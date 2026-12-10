"use client";

import { useEffect, useState } from "react";
import type { SlideProps } from "@/scenarios";
import { personaVideo } from "@/lib/personaVideo";
import { Entrance } from "@/components/motion/Entrance";
import { Scroll, Zoom, useLater } from "@/components/motion/Camera";
import { playTapChain } from "@/components/TapCue/tapChain";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { AssistantBar } from "@/components/assistant/AssistantBar";
import { ACCOUNTANT_SCROLL, ACCOUNTANT_TABS, AccountantDashboard } from "./AccountantDashboard";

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

/** Вкладка, на которой бухгалтер уходит с экрана 7 — с неё же начинается экран 8 */
const LAST_TAB = 2;

/**
 * Прокрутка дашборда вниз — вкладки поднимаются к верху экрана, виден ряд «Сводки» и лента
 * операций. Затем один курсор, не исчезая, проходит по вкладкам: «С чего начать» →
 * «Тарифы и подписки»; наполнение каждый раз плавно сменяется.
 */
export function AccountantScroll({ active }: SlideProps) {
  const on = useLater(active, 250);
  // прокрутка (1.4 с) закончилась — курсор идёт по вкладкам
  const go = useLater(active, 1800);
  const [tab, setTab] = useState(0);
  useEffect(() => {
    if (!go) return;
    const slide = document.querySelector('[aria-roledescription="слайд"][data-active]');
    const find = (name: string) => (slide ? [...slide.querySelectorAll<HTMLElement>(`[data-tab="${name}"]`)] : []);
    if (reducedMotion()) {
      const id = setTimeout(() => setTab(LAST_TAB));
      return () => clearTimeout(id);
    }
    const abort = new AbortController();
    void playTapChain(
      [
        { targets: () => find(ACCOUNTANT_TABS[1]), onPress: () => setTab(1) },
        // между кликами — время рассмотреть «С чего начать» (gap + переезд)
        { targets: () => find(ACCOUNTANT_TABS[2]), onPress: () => setTab(2) },
      ],
      abort.signal,
      { pauses: [1400] },
    );
    return () => abort.abort();
  }, [go]);
  return (
    <Scroll>
      <AccountantDashboard scrollY={on ? ACCOUNTANT_SCROLL : 0} tab={tab} />
    </Scroll>
  );
}

/**
 * Камера едет к кнопке роли, под ней открывается окно.
 * Сначала дашборд прокручивается наверх, и только потом приближается целиком: если делать
 * это одновременно, карточки едут под шапкой, которая лишь масштабируется, — вёрстка «плывёт».
 * Дальше один курсор, не исчезая: жмёт «Бухгалтер» → окно ролей раскрывается → курсор
 * подлетает к «Предприниматель», жмёт — и слайд сам переходит к смене персоны (без «Далее»).
 */
export function AccountantZoom({ active, onDone }: SlideProps) {
  // ролик смены персоны грузим заранее — к нажатию на «Предприниматель» первый кадр уже готов
  useEffect(() => void personaVideo(), []);
  const top = useLater(active, 150);
  // прокрутка (1.4 с, ease-in-out) к этому моменту почти закончилась
  const on = useLater(active, 1350);
  // камера почти доехала — курсор начинает подлёт к кнопке роли
  const go = useLater(active, 1900);
  const [pressed, setPressed] = useState(false);
  useEffect(() => {
    if (!go) return;
    const slide = document.querySelector('[aria-roledescription="слайд"][data-active]');
    const find = (selector: string) => (slide ? [...slide.querySelectorAll<HTMLElement>(selector)] : []);
    if (reducedMotion()) {
      const id = setTimeout(() => {
        setPressed(true);
        onDone();
      }, 600);
      return () => clearTimeout(id);
    }
    const abort = new AbortController();
    void playTapChain(
      [
        { targets: () => find("[data-role-button]"), onPress: () => setPressed(true) },
        { targets: () => find('[data-role="Предприниматель"]') },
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
        <AccountantDashboard scrollY={top ? 0 : ACCOUNTANT_SCROLL} tab={LAST_TAB} rolePopover bar={false} />
      </Zoom>
      {/* в макете строка ассистента не приближается вместе с дашбордом */}
      <AssistantBar />
    </Scroll>
  );
}
