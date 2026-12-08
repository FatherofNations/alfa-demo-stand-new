import type { ReactNode } from "react";
import styles from "./PageFrame.module.css";

/**
 * Страница интерфейса в координатах макета: 1600×900 (кадры сценариев в Figma).
 * Экран ноутбука — 1030.82×579.836, те же 16:9, поэтому вся страница вписывается
 * одним transform: scale(0.6442625). Внутри верстаем в пикселях кадра 1600×900.
 * В плеере v2 страница на весь экран: ширина 1600, высота по экрану (≥ 900) — низ страницы
 * (панели, поля ввода) привязываем к bottom, а не к top.
 */
export function PageFrame({ children }: { children: ReactNode }) {
  return <div className={styles.page} data-page-frame>{children}</div>;
}
