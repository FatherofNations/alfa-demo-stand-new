"use client";

import type { SlideProps } from "@/scenarios";
import { expertVideo } from "@/lib/personaVideo";
import { PersonaSwitch } from "@/components/PersonaSwitch/PersonaSwitch";
import { ExpertDashboard } from "./ExpertDashboard";

/**
 * Смена персоны Альфа-Босс → Финансовый эксперт — тот же переход, что у МСБ
 * (бухгалтер → предприниматель): портрет «Финансовый эксперт» в «Режиме главной»
 * раскрывается в ролик, ролик сворачивается в аватар эксперта в шапке дашборда.
 * Аватар нарезан из последнего кадра ролика (кроп: центр 0.503 ширины, верх 0.02,
 * сторона 0.5 высоты), поэтому подмены картинки нет: лицо в кадре в точке
 * (50.5%, 27%), в конце сжатия — translate(-0.5%, 23%) scale(2).
 */
export function ExpertSwitch({ active, onDone }: SlideProps) {
  return (
    <PersonaSwitch
      active={active}
      onDone={onDone}
      from='[data-mode="expert"] [class*="modePortrait"]'
      to='[data-part="topbar"] [data-flip="role"] img'
      fromImage="ksb-boss/portrait-expert"
      poster="persona/switch-ksb-first"
      video={expertVideo}
      face={{ origin: "50.5% 27%", shift: [-0.5, 23] }}
      ring={false}
    >
      <ExpertDashboard />
    </PersonaSwitch>
  );
}
