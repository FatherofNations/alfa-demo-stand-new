"use client";

import { useSyncExternalStore } from "react";

/**
 * Fullscreen API с префиксами WebKit: Safari на iPad до 16.4 знает только webkit-варианты.
 * На iPhone полноэкранного режима для страницы нет вовсе — там поможет только «На экран Домой» (PWA).
 */
type WebkitDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type WebkitElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

const doc = () => document as WebkitDocument;

export function fullscreenSupported() {
  return Boolean(document.fullscreenEnabled || doc().webkitFullscreenEnabled);
}

export function isFullscreen() {
  return Boolean(document.fullscreenElement || doc().webkitFullscreenElement);
}

/** Запущено как приложение с экрана «Домой» — браузерного интерфейса и так нет */
export function isStandalone() {
  // (display-mode: fullscreen) в Chromium срабатывает и в обычном Fullscreen API — его не считаем
  const pwaFullscreen = window.matchMedia("(display-mode: fullscreen)").matches && !isFullscreen();
  return (
    pwaFullscreen ||
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export async function enterFullscreen() {
  const el = document.documentElement as WebkitElement;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" });
    else await el.webkitRequestFullscreen?.();
  } catch {
    // отказ браузера — остаёмся в окне
  }
}

export async function exitFullscreen() {
  try {
    if (document.exitFullscreen) await document.exitFullscreen();
    else await doc().webkitExitFullscreen?.();
  } catch {
    // уже вышли
  }
}

function subscribe(cb: () => void) {
  document.addEventListener("fullscreenchange", cb);
  document.addEventListener("webkitfullscreenchange", cb);
  return () => {
    document.removeEventListener("fullscreenchange", cb);
    document.removeEventListener("webkitfullscreenchange", cb);
  };
}

/** Текущее состояние полноэкранного режима (на сервере — false) */
export function useIsFullscreen() {
  return useSyncExternalStore(subscribe, isFullscreen, () => false);
}
