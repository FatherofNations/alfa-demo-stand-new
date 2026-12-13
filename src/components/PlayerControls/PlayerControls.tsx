import { useId } from "react";
import { ArrowRightIcon } from "@/components/icons/ArrowRightIcon";
import styles from "./PlayerControls.module.css";
import hint from "./NextHint.module.css";

type PlayerControlsProps = {
  onPrev: () => void;
  onNext: () => void;
  prevLabel?: string;
  nextLabel?: string;
  /** «Далее» временно недоступно (идёт клик или вход слайда) */
  nextDisabled?: boolean;
};

/** «Union» из макета: большой круг Ø150 и малый Ø70, соединённые перемычкой */
const UNION =
  "M148 0C189.421 0 223 33.5786 223 75C223 116.421 189.421 150 148 150C122.785 150 100.477 137.557 86.8803 118.477C83.6323 113.919 79.5059 106.997 74.5 109.5C73.5 110 71.5 110 70 115.5C69.9993 115.503 69.9929 115.501 69.9929 115.504C69.7232 134.602 54.1616 150 35 150C15.67 150 0 134.33 0 115C0 95.67 15.67 80 35 80C43.389 80 51.0885 82.9516 57.117 87.8728C60.6214 90.7335 64.2696 95.1026 68.5 93.5C70.8153 92.6229 72 91.5 72.5 88.5C72.5906 87.9561 73 79.1053 73 75C73 33.5786 106.579 0 148 0Z";

/** Figma 6583:23204 «Кнопки»: → вперёд (белый круг), ← назад (полупрозрачный круг) */
export function PlayerControls({ onPrev, onNext, prevLabel = "Назад", nextLabel = "Далее", nextDisabled = false }: PlayerControlsProps) {
  const id = useId().replace(/:/g, "");
  return (
    <div className={styles.controls}>
      <svg className={styles.union} viewBox="0 0 223 150" fill="none" aria-hidden>
        <defs>
          <path id={`${id}-shape`} d={UNION} />
          <linearGradient id={`${id}-fill`} x1="78.5" y1="101" x2="68" y2="105" gradientUnits="userSpaceOnUse">
            <stop stopColor="white" />
            <stop offset="1" stopColor="white" stopOpacity="0.16" />
          </linearGradient>
          <linearGradient id={`${id}-stroke`} x1="201" y1="23.5" x2="46.5807" y2="-30.1441" gradientUnits="userSpaceOnUse">
            <stop stopColor="white" />
            <stop offset="0.5" stopColor="white" stopOpacity="0" />
            <stop offset="1" stopColor="white" />
          </linearGradient>
          <mask id={`${id}-inside`} fill="white">
            <use href={`#${id}-shape`} />
          </mask>
        </defs>
        <use href={`#${id}-shape`} fill={`url(#${id}-fill)`} />
        {/* внутренняя обводка 1px: stroke 2 с маской по форме */}
        <use
          href={`#${id}-shape`}
          stroke={`url(#${id}-stroke)`}
          strokeOpacity="0.16"
          strokeWidth="2"
          mask={`url(#${id}-inside)`}
        />
      </svg>

      <button type="button" className={`${styles.button} ${styles.next} ${hint.forward}`} onClick={onNext} disabled={nextDisabled} aria-label={nextLabel}>
        <ArrowRightIcon size={32} color="#000" />
      </button>
      <button type="button" className={`${styles.button} ${styles.prev}`} onClick={onPrev} aria-label={prevLabel}>
        <ArrowRightIcon size={32} color="#fff" className={styles.flip} />
      </button>
    </div>
  );
}
