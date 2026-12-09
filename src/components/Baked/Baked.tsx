import { Picture, type AssetName } from "@/components/Picture/Picture";
import { px } from "@/lib/glow";
import styles from "./Baked.module.css";

/** Области должны совпадать с константами скриптов scripts/figma/bake-*.mjs. */
export function BakedBackground({ name, desktop }: { name: AssetName; desktop?: AssetName }) {
  if (!desktop) return <Picture name={name} className={styles.player} priority />;

  return (
    <>
      <div className={styles.tablet}>
        <Picture name={name} className={styles.background} priority />
      </div>
      <div className={styles.desktop}>
        <Picture name={desktop} className={styles.background} priority />
      </div>
    </>
  );
}

/** Резкий слой планеты может перекрывать нижнюю часть карточек. */
export function BakedPlanet({
  name, top, desktop, desktopTop,
}: {
  name: AssetName;
  top: number;
  desktop: AssetName;
  desktopTop: number;
}) {
  return (
    <>
      <div className={styles.tablet} aria-hidden>
        <Picture name={name} className={styles.planet} style={{ top: px(top), height: px(900 - top) }} priority />
      </div>
      <div className={styles.desktop} aria-hidden>
        <Picture name={desktop} className={styles.planet} style={{ top: px(desktopTop), height: px(1150 - desktopTop) }} priority />
      </div>
    </>
  );
}
