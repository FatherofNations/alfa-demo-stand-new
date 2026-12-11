import { PRESS_EASE, SPRING_EASE } from "@/components/TapCue/cursorConfig";
import { cursorVisual } from "@/components/TapCue/tapCue";
import { expectClick, isRecording, scopeOf } from "@/components/TapCue/cursorRecord";
import { scaleOf } from "@/components/motion/reducedMotion";

const REVEAL = "cubic-bezier(0.22, 1, 0.36, 1)";
export const IN_OUT = "cubic-bezier(0.45, 0, 0.55, 1)";

export type Frame = [seconds: number, style: Keyframe];
export type Pose = [seconds: number, ...values: number[]];

export const set = (opacity: number): Keyframe => ({ opacity, easing: IN_OUT });
export const move = (x: number, y: number, scale = 1): Keyframe => ({
  transform: `translate(${x}rem, ${y}rem) scale(${scale})`,
});

// Кубическая интерполяция с общей скоростью на стыках. Нулевые касательные
// на разворотах и выдержках удерживают координаты в пределах опорных значений.
export function smoothPath(poses: Pose[], style: (...values: number[]) => Keyframe): Frame[] {
  const slopes = poses.slice(1).map(([time, ...values], index) => {
    const [before, ...previous] = poses[index];
    return values.map((value, axis) => (value - previous[axis]) / (time - before));
  });
  const tangents = poses.map(([, ...values], index) => values.map((_, axis) => {
    const before = slopes[index - 1]?.[axis] ?? 0;
    const after = slopes[index]?.[axis] ?? 0;
    return before * after > 0 ? 2 / (1 / before + 1 / after) : 0;
  }));

  const frames: Frame[] = [];
  slopes.forEach((slope, index) => {
    const [start, ...from] = poses[index];
    const [end, ...to] = poses[index + 1];
    const duration = end - start;
    const samples = slope.every((value) => value === 0) ? 1 : Math.max(12, Math.ceil(duration * 60));
    for (let sample = 0; sample < samples; sample++) {
      const t = sample / samples;
      const weight = t * t * (3 - 2 * t);
      const values = from.map((value, axis) =>
        value + (to[axis] - value) * weight
        + duration * t * (1 - t) * (
          (1 - t) * tangents[index][axis] - t * tangents[index + 1][axis]
        ),
      );
      frames.push([start + duration * t, style(...values)]);
    }
  });
  const [end, ...values] = poses[poses.length - 1];
  frames.push([end, style(...values)]);
  return frames;
}

type Insert = [at: number, extra: number];

export function createSceneTimeline(stage: HTMLElement, reduced: boolean, inserts: readonly Insert[], focusColor = "rgb(3 3 6 / 0.75)") {
  const warp = (t: number) => inserts.reduce((sum, [at, extra]) => (at <= t ? sum + extra : sum), t);
  /** Обратный перевод для покадровой отрисовки (лицо ассистента замирает на время пауз) */
  const unwarp = (t: number) => {
    let shift = 0;
    for (const [at, extra] of inserts) {
      const start = at + shift;
      if (t < start) break;
      if (t < start + extra) return at;
      shift += extra;
    }
    return t - shift;
  };

  const animations: Animation[] = [];
  const find = (name: string) => stage.querySelector<HTMLElement>(`[data-track="${name}"]`)!;

  /** frames — в сценарном времени; real: времена уже на реальной шкале (курсор) */
  function animate(element: Element, script: Frame[], options: KeyframeAnimationOptions = {}, real = false) {
    const frames: Frame[] = real ? script : script.map(([at, style]) => [warp(at), style]);
    const start = frames[0][0];
    const end = frames[frames.length - 1][0];
    animations.push(element.animate(
      frames.map(([at, style]) => ({ ...style, offset: (at - start) / (end - start) })),
      { delay: start * 1000, duration: (end - start) * 1000, fill: "both", ...options },
    ));
  }

  function track(name: string, frames: Frame[]) {
    animate(find(name), frames);
  }

  for (const element of stage.querySelectorAll<HTMLElement>("[data-in], [data-out]")) {
    const from = element.dataset.in === undefined ? undefined : Number(element.dataset.in);
    const until = element.dataset.out === undefined ? undefined : Number(element.dataset.out);
    const F = from === undefined ? undefined : warp(from);
    const U = until === undefined ? undefined : warp(until);
    // вставленное значение проявляется мягко: из лёгкого размытия и чуть снизу
    if (element.hasAttribute("data-paste") && F !== undefined) {
      const shown = { opacity: 1, visibility: "visible" };
      animate(element, reduced
        ? [[F, { opacity: 0, visibility: "hidden" }], [F + 0.08, shown]]
        : [
            [F, { opacity: 0, visibility: "hidden", filter: "blur(4rem)", transform: "translateY(6rem) scale(0.94)", easing: REVEAL }],
            [F + 0.42, { ...shown, filter: "blur(0rem)", transform: "none" }],
          ], {}, true);
      continue;
    }
    const fadeOnly = element.hasAttribute("data-fade");
    const speed = reduced ? 0.08 : fadeOnly ? 0.12 : Number(element.dataset.speed ?? 0.44);
    const exitSpeed = reduced || fadeOnly ? speed : Number(element.dataset.exit ?? 0.43);
    const rest = { opacity: 1, visibility: fadeOnly ? "inherit" : "visible" };
    const away = { opacity: 0, visibility: "hidden" };
    const fade: Frame[] = F === undefined
      ? [[0, rest]]
      : [[F, { ...away, easing: REVEAL }], [F + speed, rest]];
    if (U !== undefined) {
      fade.push([U, { ...rest, easing: IN_OUT }], [U + exitSpeed, away]);
    }
    animate(element, fade, {}, true);

    if (reduced || fadeOnly) continue;
    const letter = element.parentElement?.dataset.track === "letter-title";
    const rise = Number(element.dataset.rise ?? 16);
    const slide = (y: number, blur = 0): Keyframe => ({
      transform: `translateY(${y}rem)`,
      ...(letter ? { filter: `blur(${blur}rem)` } : {}),
      easing: IN_OUT,
    });
    const motion: Frame[] = F === undefined ? [[0, slide(0)]] : [[F, slide(rise, 5)], [F + speed, slide(0)]];
    if (U !== undefined) motion.push([U, slide(0)], [U + exitSpeed, slide(letter ? -8 : -12, letter ? 4 : 0)]);
    animate(element, motion, {}, true);
  }

  // Поле, в которое вставляется значение, подсвечено рамкой — видно, куда «печатаем»
  if (!reduced) {
    for (const field of stage.querySelectorAll<HTMLElement>("[data-focus]")) {
      const at = warp(Number(field.dataset.focus));
      const off = { boxShadow: "inset 0 0 0 1.5rem rgb(3 3 6 / 0)" };
      const on = { boxShadow: `inset 0 0 0 1.5rem ${focusColor}` };
      animate(field, [
        [at - 0.2, { ...off, easing: IN_OUT }], [at, on], [at + 0.55, { ...on, easing: IN_OUT }], [at + 0.8, off],
      ], {}, true);
    }
    // Кнопка отправки нажимается — значения уходят в чат
    for (const button of stage.querySelectorAll<HTMLElement>("[data-press]")) {
      const at = warp(Number(button.dataset.press));
      animate(button, [
        [at - 0.14, { scale: "1", easing: PRESS_EASE }],
        [at, { scale: "0.88" }],
        [at + 0.06, { scale: "0.88", easing: SPRING_EASE }],
        [at + 0.4, { scale: "1" }],
      ], {}, true);
    }
  }

  const cursorAnchors: HTMLElement[] = [];
  const cursorDraws: ((time: number) => void)[] = [];

  /** Курсор жмёт target; hold — удержание, мс (для перетаскивания). Возвращает момент, когда палец прижат (реальная шкала, с) */
  let cues = 0;
  const recordCancels: (() => void)[] = [];
  function cueCursor(anchor: HTMLElement, target: HTMLElement, x: number, y: number, at: number, hold?: number) {
    const key = `${scopeOf(stage)}#i${cues++}`;
    if (isRecording()) {
      // запись: курсора нет, сцена идёт сама — ведущий кликает по цели, когда она на экране
      // рамка — как при показе: размер вёрстки цели вокруг её центра (без анимаций масштаба)
      recordCancels.push(
        expectClick(key, () => [target], undefined, true, () => {
          const r = target.getBoundingClientRect();
          const k = scaleOf(stage);
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const w = (target.offsetWidth * k) / 2;
          const h = (target.offsetHeight * k) / 2;
          return { left: cx - w, top: cy - h, right: cx + w, bottom: cy + h };
        }),
      );
      return warp(at);
    }
    if (reduced) return warp(at);
    // рамка цели вокруг точки касания — по размерам вёрстки (на старте цель ещё может быть сжата анимацией)
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
    const w = target.offsetWidth / rem;
    const h = target.offsetHeight / rem;
    const cursor = cursorVisual(stage, x, y, { hold, path: { key, box: { left: -w / 2, top: -h / 2, width: w, height: h } } });
    cursorAnchors.push(anchor);
    anchor.append(...cursor.nodes);
    const cursorStart = warp(at) - cursor.navigate / 1000;
    for (const node of cursor.nodes) {
      for (const animation of node.getAnimations({ subtree: true })) {
        const effect = animation.effect!;
        const timing = effect.getTiming();
        effect.updateTiming({
          delay: cursorStart * 1000 + (timing.delay ?? 0),
          fill: timing.duration === cursor.total ? "both" : timing.fill,
        });
        animations.push(animation);
      }
    }
    cursorDraws.push((time) => {
      const local = (time - cursorStart) * 1000;
      if (local >= 0 && local < cursor.total) cursor.tick?.(local);
    });
    const press = cursorStart + cursor.pressAt / 1000;
    const pressed = press + cursor.press / 1000;
    const release = pressed + cursor.hold / 1000;
    // нажатие — только масштаб: затемнение filter'ом делило карточку на серую и белую зоны
    // (фото и подложка карточки — разные слои)
    animate(target, [
      [press, { scale: "1", easing: PRESS_EASE }],
      [pressed, { scale: "0.96" }],
      [release, { scale: "0.96", easing: SPRING_EASE }],
      [release + cursor.release / 1000, { scale: "1" }],
    ], {}, true);
    return pressed;
  }

  function play(scriptDuration: number, drawAssistant: (time: number) => void, done: () => void) {
    const duration = warp(scriptDuration);
    let raf = 0;
    // Дорожки браузера и отрисовка лица используют одну шкалу.
    const start = Number(document.timeline.currentTime ?? performance.now());
    animations.forEach((animation) => { animation.startTime = start; });

    function tick(time: number) {
      const seconds = Math.max(0, Math.min(duration, (time - start) / 1000));
      drawAssistant(unwarp(seconds));
      cursorDraws.forEach((draw) => draw(seconds));
      if (seconds < duration) raf = requestAnimationFrame(tick);
      else done();
    }

    tick(start);
    return () => {
      cancelAnimationFrame(raf);
      animations.forEach((animation) => animation.cancel());
      cursorAnchors.forEach((anchor) => anchor.replaceChildren());
      recordCancels.forEach((cancel) => cancel());
    };
  }

  return { find, warp, animate, track, cueCursor, play };
}
