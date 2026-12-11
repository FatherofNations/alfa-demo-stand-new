"use client";

import { useSyncExternalStore } from "react";

/** Показывать предложение полноэкранного режима при входе (пока выключено) */
const SHOW_OFFER = false as boolean;
import {
  enterFullscreen,
  exitFullscreen,
  fullscreenSupported,
  isStandalone,
  useIsFullscreen,
} from "@/lib/fullscreen";
import styles from "./Fullscreen.module.css";

const noopSubscribe = () => () => {};

/**
 * Полноэкранный режим:
 * — при открытии — затемнение с кнопкой «На весь экран» по центру (вход только по жесту пользователя);
 * — после входа — подсказка, как выйти (гаснет сама, CSS-анимацией);
 * — в углу — маленькая кнопка входа/выхода (на случай, если вышли системным жестом).
 * Если API нет (iPhone) или демо запущено с экрана «Домой» — ничего не показываем.
 */
/** corner — показывать кнопку в правом верхнем углу (плеер с полоской держит свою кнопку в полоске) */
export function Fullscreen({ corner = true }: { corner?: boolean }) {
  // на сервере и при гидратации — false, затем реальное значение
  const available = useSyncExternalStore(noopSubscribe, () => fullscreenSupported() && !isStandalone(), () => false);
  const fullscreen = useIsFullscreen();
  // предложение «На весь экран / Продолжить в окне» при входе пока скрыто — может, вернём
  const offer = SHOW_OFFER && !fullscreen;

  if (!available) return null;

  return (
    <>
      {offer ? (
        <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Полноэкранный режим">
          <button type="button" className={styles.enter} onClick={() => void enterFullscreen()}>
            <ExpandIcon />
            На весь экран
          </button>
          <button type="button" className={styles.skip}>
            Продолжить в окне
          </button>
        </div>
      ) : corner ? (
        <button
          type="button"
          className={styles.toggle}
          onClick={() => void (fullscreen ? exitFullscreen() : enterFullscreen())}
          aria-label={fullscreen ? "Выйти из полноэкранного режима" : "На весь экран"}
        >
          {fullscreen ? <CollapseIcon /> : <ExpandIcon />}
        </button>
      ) : null}

      {fullscreen ? (
        <div className={styles.hint} role="status">
          Полноэкранный режим. {corner ? <>Выйти — кнопка <CollapseIcon className={styles.hintIcon} /> в правом верхнем углу<span className={styles.keyboard}> или клавиша Esc</span></> : <>Выйти — клавиша Esc</>}
        </div>
      ) : null}
    </>
  );
}

export function ExpandIcon({ className }: { className?: string }) {
  return (
    <svg className={className ?? styles.icon} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CollapseIcon({ className }: { className?: string }) {
  return (
    <svg className={className ?? styles.icon} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
