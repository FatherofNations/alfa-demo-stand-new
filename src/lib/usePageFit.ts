import { useLayoutEffect, type RefObject } from "react";

/** Размер страницы в «пикселях макета»: ширина не меньше 1600, высота не меньше 900 */
const DESIGN_W = 1600;
const DESIGN_H = 900;

/**
 * Вписывает страницу (PageFrame) в элемент целиком, без полей: масштаб — так, чтобы
 * страница 1600×900 влезла по меньшей стороне, а лишнее место ушло в ширину или высоту
 * страницы (≥ 1600 × ≥ 900). Пишет --page-w, --page-h, --page-scale на элемент.
 */
export function usePageFit(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const pageW = Math.max(DESIGN_W, (DESIGN_H * w) / h);
      const scale = w / (pageW * rem);
      const pageH = h / (scale * rem);
      el.style.setProperty("--page-w", `${pageW}rem`);
      el.style.setProperty("--page-h", `${pageH}rem`);
      el.style.setProperty("--page-scale", `${scale}`);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [ref]);
}
