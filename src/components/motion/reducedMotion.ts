// Веб-стенд всегда показывает полный сценарий, включая анимации и автоклики.
export const reducedMotion = () => false;

/** Во сколько раз элемент уменьшен трансформами предков (страница вписана через scale) */
export function scaleOf(el: HTMLElement) {
  return el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;
}
