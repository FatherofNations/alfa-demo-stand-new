import { dodgePairStyle, type DodgePairSpec } from "@/lib/glow";

/**
 * Свечение из Figma (круг с Layer blur) из пары слоёв normal + color-dodge поверх чёрного —
 * готовым градиентом, без CSS-фильтров и mix-blend-mode (см. src/lib/glow.ts).
 */
export function DodgeGlow(props: DodgePairSpec) {
  return <div aria-hidden style={dodgePairStyle(props)} />;
}
