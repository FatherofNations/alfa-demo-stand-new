"use client";

import type { SlideProps } from "@/scenarios";
import { personaVideo } from "@/lib/personaVideo";
import { PersonaSwitch } from "@/components/PersonaSwitch/PersonaSwitch";
import { HomeDashboard } from "@/slides/small/home/HomeDashboard";

/**
 * Смена персоны бухгалтер → предприниматель: аватарка «Предприниматель» в «Вид главной»
 * раскрывается в ролик, ролик сворачивается в аватар профиля на дашборде.
 * Кадр в аватаре — лицо крупно, как в макете (кроп 0.351/0.052, сторона 0.281 кадра 16:9):
 * лицо в кадре в точке (48.5%, 30.2%), в конце сжатия — translate(1.5%, 19.8%) scale(2);
 * аватар профиля нарезан из последнего кадра ролика, поэтому подмены картинки нет.
 */
export function PersonaSwitchVideo({ active, onDone }: SlideProps) {
  return (
    <PersonaSwitch
      active={active}
      onDone={onDone}
      from='[data-role="Предприниматель"] [class*="rolePortrait"]'
      to='[data-part="topbar"] picture:last-child img'
      fromImage="accountant/avatar-entrepreneur"
      poster="persona/switch-first"
      video={personaVideo}
      face={{ origin: "48.5% 30.2%", shift: [1.5, 19.8] }}
    >
      <HomeDashboard />
    </PersonaSwitch>
  );
}
