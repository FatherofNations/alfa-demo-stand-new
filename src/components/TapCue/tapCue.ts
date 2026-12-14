"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { CURSOR, PRESS_EASE, SPRING_EASE } from "./cursorConfig";
import { prototypeCursor } from "./cursorMotion";
import { activeScope, activeSlide, expectClick, isRecording } from "./cursorRecord";

type Box = { left: number; top: number; right: number; bottom: number };

const union = (boxes: Box[]) => {
  const left = Math.min(...boxes.map((r) => r.left));
  const top = Math.min(...boxes.map((r) => r.top));
  const right = Math.max(...boxes.map((r) => r.right));
  const bottom = Math.max(...boxes.map((r) => r.bottom));
  return {
    left,
    top,
    width: right - left,
    height: bottom - top,
    right,
    bottom,
  };
};

/**
 * Видимая часть целей: у каждой — объединение рамок дочерних элементов без декоративных
 * (`aria-hidden`: свечение поля ввода шире самого поля), а если детей нет — сам элемент;
 * у нескольких целей (строка уведомления: текст + действие) — их общая рамка.
 * Курсор встаёт в её центр. У строки подсказки во всю ширину чата это иконка + текст.
 */
export function contentRect(targets: HTMLElement[]) {
  return union(
    targets.flatMap((el) => {
      const kids = [...el.children]
        .filter((c) => c.getAttribute("aria-hidden") !== "true")
        .map((c) => c.getBoundingClientRect())
        .filter((r) => r.width && r.height);
      return kids.length ? kids : [el.getBoundingClientRect()];
    }),
  );
}

/** Цель уже видна (уведомление на главной проявляется не сразу) */
export const visible = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return (
    r.width > 0 && r.height > 0 && Number(getComputedStyle(el).opacity) > 0.5
  );
};

export function nudgeKeptCursor(dy: number, duration = 700) {
  if (!reducedMotion() && !isRecording()) prototypeCursor()?.moveBy(0, dy, duration);
}

export function parkKeptCursor(avoid: HTMLElement, gap = 24) {
  if (!reducedMotion() && !isRecording()) prototypeCursor()?.park(avoid, gap);
}

/** Сохраняем отклик всех частей цели, даже если нажатие приходится на текст внутри строки. */
function pressTargets(targets: HTMLElement[]) {
  const box = contentRect(targets);
  const { press, hold, release } = CURSOR;
  const duration = press + hold + release;
  for (const target of targets) {
    const own = target.getBoundingClientRect();
    const origin = target.style.transformOrigin;
    const x = box.left + box.width / 2 - own.left;
    const y = box.top + box.height / 2 - own.top;
    target.style.transformOrigin = `${100 * x / own.width}% ${100 * y / own.height}%`;
    const anim = target.animate([
      { transform: "none", filter: "brightness(1)", easing: PRESS_EASE },
      { offset: press / duration, transform: "scale(0.96)", filter: "brightness(0.78)" },
      { offset: (press + hold) / duration, transform: "scale(0.96)", filter: "brightness(0.78)", easing: SPRING_EASE },
      { transform: "none", filter: "brightness(1)" },
    ], { duration });
    anim.onfinish = anim.oncancel = () => { target.style.transformOrigin = origin; };
  }
}

export async function playTap(
  targets: HTMLElement[],
  options: { key?: string; words?: string; signal?: AbortSignal; keepLabel?: boolean; keep?: boolean } = {},
) {
  const cursor = prototypeCursor();
  if (!cursor || !targets.length) return true;
  // На паузе ведущий мог прокрутить историю вверх. Сначала возвращаем
  // последние подсказки в кадр, потом измеряем цель и ведём к ней стрелку.
  const feed = targets[0].closest<HTMLElement>('[data-part="messages"]');
  if (feed && feed.scrollTop !== 0 && targets[0].hasAttribute("data-suggestion")) {
    const from = feed.scrollTop;
    const start = performance.now();
    let progress = 0;
    while (progress < 1) {
      const now = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
      if (options.signal?.aborted || !activeSlide()?.contains(targets[0])) return false;
      progress = Math.min(1, Math.max(0, now - start) / 420);
      feed.scrollTop = from * (1 - progress) ** 3;
    }
  }
  return cursor.tap({
    ...options,
    box: () => contentRect(targets),
    onDip: () => pressTargets(targets),
  }, true);
}

let busy = false;
/** Активный слайд ещё проигрывает вход (см. SlideViewport) */
let animating = false;
const lockListeners = new Set<() => void>();
const emitLock = () => lockListeners.forEach((listener) => listener());
const subscribeLock = (listener: () => void) => {
  lockListeners.add(listener);
  return () => void lockListeners.delete(listener);
};

function setBusy(value: boolean) {
  busy = value;
  emitLock();
}

/** SlideViewport сообщает, идут ли ещё анимации входа активного слайда */
export function setSlideAnimating(value: boolean) {
  if (animating === value) return;
  animating = value;
  emitLock();
}

/** «Далее» недоступно: идёт имитация клика или слайд ещё не доиграл анимацию */
export const isNavLocked = () => busy || animating;

/** То же для кнопки: перерисовка, когда блокировка снимается */
export function useNavLocked() {
  return useSyncExternalStore(subscribeLock, isNavLocked, () => false);
}

const continuations = new WeakMap<HTMLElement, () => void>();

/** Одна пауза внутри слайда. Первое «Далее» продолжает сцену без смены экрана. */
export function useWaitForNext(waiting: boolean) {
  const [resumed, setResumed] = useState(false);
  useEffect(() => {
    if (!waiting || resumed) return;
    const slide = activeSlide();
    if (!slide) return;
    continuations.set(slide, () => setResumed(true));
    return () => { continuations.delete(slide); };
  }, [waiting, resumed]);
  return resumed;
}

/**
 * Обёртка «Далее» для ведущего (кнопка, клавиши, свайп): если у слайда задан `tap` и элемент
 * на экране, сначала касание, потом `onNext`. Пока касание идёт или слайд доигрывает
 * анимацию, «Далее» игнорируется; «Назад» — только во время касания (`isTapping`).
 */
export function useTapNext(
  onNext: () => void,
  selector?: string,
  /** Реплика курсора перед этим кликом */
  words?: string,
  keep = false,
) {
  // У интерактивной кнопки есть собственное действие внутри слайда.
  // Запускаем его и при показе курсора, и при прямом нажатии.
  const finish = useCallback((targets: HTMLElement[]) => {
    if (targets.length === 1 && targets[0].matches("[data-slide-action] button")) {
      targets[0].click();
    } else {
      onNext();
    }
  }, [onNext]);

  // Режим записи: листает клик ведущего по самой цели, путь мыши сохраняется
  useEffect(() => {
    if (!isRecording() || !selector) return;
    const targets = () => {
      const slide = document.querySelector('[aria-roledescription="слайд"][data-active]');
      return slide ? [...slide.querySelectorAll<HTMLElement>(selector)] : [];
    };
    return expectClick(
      () => `${activeScope()}#next`,
      targets,
      () => {
        if (!isNavLocked()) finish(targets());
      },
      false,
      // та же рамка, в которую целится показ (playTap) — точка клика в ней совпадёт
      () => {
        const list = targets();
        return list.length ? contentRect(list) : null;
      },
    );
  }, [selector, finish]);

  return useCallback(() => {
    if (isNavLocked()) return;
    const slide = activeSlide();
    const resume = slide && continuations.get(slide);
    if (resume) {
      // Блокируем повторный клик до ближайшей проверки анимаций в SlideViewport.
      setSlideAnimating(true);
      resume();
      return;
    }
    // селектор может выбрать несколько элементов — курсор встанет в центр их общей рамки
    const targets =
      selector && slide
        ? [...slide.querySelectorAll<HTMLElement>(selector)]
        : [];
    if (!targets.length || !targets.every(visible) || reducedMotion() || isRecording()) {
      finish(targets);
      return;
    }
    setBusy(true);
    void playTap(targets, { key: `${activeScope()}#next`, words, keep }).then((pressed) => {
      setBusy(false);
      if (pressed && slide === activeSlide()) finish(targets);
    });
  }, [finish, selector, words, keep]);
}

export const isTapping = () => busy;

/**
 * Касание внутри слайда (не перед листанием): когда `when` становится true, над элементом
 * `selector` активного слайда проигрывается клик курсором; возвращает true, когда «нажатие»
 * случилось — например, пора открыть окно. При reduced motion или без элемента — сразу.
 */
export function useTapThen(when: boolean, selector: string, cue = "then") {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!when) return;
    let alive = true;
    const finish = () => alive && setDone(true);
    const slide = document.querySelector('[aria-roledescription="слайд"][data-active]');
    const targets = slide ? [...slide.querySelectorAll<HTMLElement>(selector)] : [];
    const key = `${activeScope()}#${cue}`;
    if (isRecording() && targets.length) {
      const cancel = expectClick(key, () => targets, finish, true, () => contentRect(targets));
      return () => {
        alive = false;
        cancel();
      };
    }
    if (!targets.length || !targets.every(visible) || reducedMotion()) {
      const id = window.setTimeout(finish);
      return () => {
        alive = false;
        clearTimeout(id);
      };
    }
    const abort = new AbortController();
    void playTap(targets, { key, signal: abort.signal }).then((pressed) => { if (pressed) finish(); });
    return () => {
      alive = false;
      abort.abort();
    };
  }, [when, selector, cue]);
  return done;
}
