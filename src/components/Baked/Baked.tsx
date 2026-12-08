import { Picture, type AssetName } from "@/components/Picture/Picture";
import { px } from "@/lib/glow";

/**
 * Запечённые слои фона (scripts/figma/bake-*.mjs). Координаты областей должны
 * совпадать с константами в скриптах: BG_AREA, PLANET_X, PLANET_BOTTOM.
 */

const BG_AREA = { x: -400, y: -1100, w: 1994, h: 3200 };
const PLANET_X = [-100, 1294] as const;
const PLANET_BOTTOM = 900;

/** Фон экрана в 1/4 разрешения — с запасом вокруг холста под любую ориентацию */
export function BakedBackground({ name }: { name: AssetName }) {
  return (
    <Picture
      name={name}
      priority
      style={{
        position: "absolute",
        left: px(BG_AREA.x),
        top: px(BG_AREA.y),
        width: px(BG_AREA.w),
        height: px(BG_AREA.h),
        maxWidth: "none",
      }}
    />
  );
}

/** Круг «планеты» в 2x: от его верхней точки (top) до y = 900 макета */
export function BakedPlanet({ name, top }: { name: AssetName; top: number }) {
  return (
    <Picture
      name={name}
      priority
      style={{
        position: "absolute",
        left: px(PLANET_X[0]),
        top: px(top),
        width: px(PLANET_X[1] - PLANET_X[0]),
        height: px(PLANET_BOTTOM - top),
        maxWidth: "none",
        pointerEvents: "none",
      }}
    />
  );
}
