import { Stage } from "@/components/Stage/Stage";
import { BakedBackground, BakedPlanet } from "@/components/Baked/Baked";
import { RestartButton } from "@/components/PlayerControls/RestartButton";
import type { ScenarioId } from "@/scenarios";
import styles from "./Final.module.css";

type FinalProps = {
  onHome: () => void;
  onRestart?: () => void;
  onSelect?: (id: ScenarioId) => void;
};

/** Figma 6601:578163 и 6779:199738 */
export function Final({ onHome, onRestart }: FinalProps) {
  return (
    // появление без скачка: из чёрного проступает фон, планета всплывает снизу, затем текст и кнопка
    <div className={styles.enter}>
      <Stage
        background={
          // фон поднимается вместе с планетой: в нём запечена её размытая копия в 1/4,
          // и при раздельной анимации она проглядывала из-под резкого слоя
          <div className={styles.planet}>
            <BakedBackground
              name="final/background"
              desktop="final/background-desktop"
            />
          </div>
        }
      >
        <div className={styles.planet}>
          <BakedPlanet
            name="final/planet"
            top={396}
            desktop="final/planet-desktop"
            desktopTop={640}
          />
        </div>
        <h1 className={styles.title}>
          Продолжите знакомство
          <br />с Альфа-Бизнес
        </h1>
        <button type="button" className={styles.home} onClick={onHome}>
          На Главную
        </button>
        {onRestart ? <RestartButton onClick={onRestart} /> : null}
      </Stage>
    </div>
  );
}
