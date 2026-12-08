import { Stage } from "@/components/Stage/Stage";
import { BakedBackground, BakedPlanet } from "@/components/Baked/Baked";
import styles from "./Final.module.css";

type FinalProps = {
  /** «На Главную» — к выбору сегмента */
  onHome: () => void;
};

/** Figma 6601:578163 — финальный экран после сценария */
export function Final({ onHome }: FinalProps) {
  return (
    <Stage background={<BakedBackground name="final/background" />}>
      {/* та же «планета», что на экране выбора сегмента, увеличенная в 1.2558 раза */}
      <BakedPlanet name="final/planet" top={396} />
      <h1 className={styles.title}>
        Продолжите знакомство
        <br />с Альфа-Бизнес
      </h1>
      <button type="button" className={styles.home} onClick={onHome}>
        На Главную
      </button>
    </Stage>
  );
}
