import localFont from "next/font/local";

/**
 * Шрифты из core-ds/core-components (.storybook/public/fonts).
 * Файлы уже содержат только латиницу + кириллицу (~17–27 КБ каждый).
 */

/** Интерфейсный шрифт: кнопки, подписи, бейджи. */
export const alfaInterfaceSans = localFont({
  src: [
    { path: "../fonts/alfa-interface-sans_regular.woff2", weight: "400", style: "normal" },
    { path: "../fonts/alfa-interface-sans_medium.woff2", weight: "500", style: "normal" },
    { path: "../fonts/alfa-interface-sans_bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-alfa",
  display: "swap",
  preload: true,
});

/**
 * Заголовки. В макете — Styrene A LC Medium/Bold; в core-components есть
 * Styrene UI — ближайший доступный вариант того же семейства.
 */
export const styreneUI = localFont({
  src: [
    // в макетах заголовки Medium (выбор сегмента) и Bold (финал)
    { path: "../fonts/styrene-ui_medium.woff2", weight: "500", style: "normal" },
    { path: "../fonts/styrene-ui_bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-styrene",
  display: "swap",
  preload: true,
});
