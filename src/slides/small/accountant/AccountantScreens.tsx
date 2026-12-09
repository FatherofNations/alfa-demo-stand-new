"use client";

import type { SlideProps } from "@/scenarios";
import { Entrance } from "@/components/motion/Entrance";
import { Scroll, Zoom, useLater } from "@/components/motion/Camera";
import { ACCOUNTANT_SCROLL, AccountantDashboard } from "./AccountantDashboard";

/** Приближение к кнопке роли «Бухгалтер» (кадр «29»): точка, которая стоит на месте, и масштаб */
const ROLE_FOCUS: [number, number] = [1574, 14];
const ROLE_ZOOM = 1.9;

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

/** Камера едет к кнопке роли, под ней открывается окно */
export function AccountantZoom({ active }: SlideProps) {
  const on = useLater(active, 250);
  return (
    <Scroll>
      <Zoom on={on} focus={ROLE_FOCUS} scale={ROLE_ZOOM}>
        <AccountantDashboard scrollY={on ? 0 : ACCOUNTANT_SCROLL} rolePopover />
      </Zoom>
    </Scroll>
  );
}
