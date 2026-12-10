import type { SlideStatus } from "@/scenarios";
import styles from "./StatusBadge.module.css";

const LABEL: Record<SlideStatus, string> = {
  done: "Сделано",
  "2027": "В 2027 году",
};

/**
 * Плашка под плеером (Figma 6953:179626, Badge 7145:207637 / 7145:214289): уже в проде
 * или запланировано. Смена статуса — новая плашка проявляется поверх с лёгким масштабом.
 */
export function StatusBadge({ status, className }: { status: SlideStatus; className?: string }) {
  return (
    <div className={[styles.root, className].filter(Boolean).join(" ")} aria-live="polite">
      <span key={status} className={styles.badge} data-status={status}>
        {LABEL[status]}
      </span>
    </div>
  );
}
