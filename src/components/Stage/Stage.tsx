import type { ReactNode } from "react";
import styles from "./Stage.module.css";

type StageProps = {
  /**
   * Фон экрана. Позиционируется в координатах макета от центра холста,
   * но не обрезается по его краям — растягивается на весь вьюпорт,
   * поэтому при любом соотношении сторон по бокам нет пустых полос.
   */
  background?: ReactNode;
  children: ReactNode;
  className?: string;
};

/**
 * Холст 1194×834 или 1920×1080 «пикселей макета», вписанный в экран по центру.
 * Внутри — абсолютная/флекс-вёрстка в px из Figma (px → rem через PostCSS).
 */
export function Stage({ background, children, className }: StageProps) {
  return (
    <div className={styles.viewport}>
      {background ? (
        <div className={styles.backdrop} aria-hidden>
          <div className={styles.canvas}>{background}</div>
        </div>
      ) : null}
      <div className={[styles.canvas, styles.content, className].filter(Boolean).join(" ")}>
        {children}
      </div>
    </div>
  );
}
