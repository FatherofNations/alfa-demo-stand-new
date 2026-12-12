import { CursorView } from "@/components/CursorLab/cursorView";
import type { Goal } from "@/components/CursorLab/cursorSim";
import { scaleOf } from "@/components/motion/reducedMotion";
import { CURSOR, PROTOTYPE_TUNING } from "./cursorConfig";
import { createCursorLabel } from "./cursorLabel";
import { activeSlide, recordedPath, recordedRoute } from "./cursorRecord";

type Rect = Pick<DOMRect, "left" | "top" | "width" | "height">;
type Cue = {
  box: () => Rect;
  key?: string;
  words?: string;
  keepLabel?: boolean;
  keep?: boolean;
  onDip?: () => void;
  hold?: number;
  signal?: AbortSignal;
};

const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;

/** Один экземпляр на весь показ. Координаты — rem страницы до масштабирования плеером. */
class CursorController {
  readonly view: CursorView;
  private stage: HTMLElement;
  private unit = 1;
  private follow?: () => void;
  private cancel?: () => void;
  private shift?: (now: number) => void;
  private lastPress = -Infinity;
  private hideTimer?: number;
  private carry = false;
  waiting = false;

  constructor(stage: HTMLElement) {
    this.stage = stage;
    this.view = new CursorView(stage, PROTOTYPE_TUNING, createCursorLabel());
    this.hide(0);
    this.view.beforeFrame = (now) => {
      this.follow?.();
      this.shift?.(now);
    };
  }

  show(duration = 80) {
    this.view.body.style.transition = `opacity ${duration}ms ease-out`;
    this.view.body.style.opacity = "1";
  }

  hide(duration = 150) {
    this.view.body.style.transition = `opacity ${duration}ms ease-in`;
    this.view.body.style.opacity = "0";
  }

  /** Стрелка живёт над слайдами: растворение, скелет и смена экрана её не перезапускают. */
  fit(page?: HTMLElement | null) {
    const rect = page?.getBoundingClientRect();
    const scale = page ? scaleOf(page) || 1 : 1;
    const w = (rect?.width || window.innerWidth) / scale;
    const h = (rect?.height || window.innerHeight) / scale;
    const unit = rem();
    this.unit = scale * unit;
    Object.assign(this.stage.style, {
      left: `${rect?.left ?? 0}px`, top: `${rect?.top ?? 0}px`,
      width: `${w}px`, height: `${h}px`, transform: `scale(${scale})`,
    });
    const sim = this.view.sim;
    const bounds = this.view.bounds;
    const width = w / unit, height = h / unit;
    if (!this.follow && !this.shift) {
      const x = bounds ? sim.pos.x / bounds.w : 0.84;
      const y = bounds ? sim.pos.y / bounds.h : 0.72;
      sim.translate(width * x - sim.pos.x, height * y - sim.pos.y);
    }
    this.view.bounds = { w: width, h: height };
    this.view.wake();
  }

  private rect(box: Rect) {
    const stage = this.stage.getBoundingClientRect();
    return {
      left: (box.left - stage.left) / this.unit,
      top: (box.top - stage.top) / this.unit,
      width: box.width / this.unit,
      height: box.height / this.unit,
    };
  }

  private goal(cue: Cue): Goal {
    const r = this.rect(cue.box());
    const path = recordedPath(cue.key);
    const replay = path && recordedRoute(path, this.view.sim.pos, r);
    return {
      x: replay?.end.x ?? r.left + r.width / 2,
      y: replay?.end.y ?? r.top + r.height / 2,
      reach: Math.min(r.width, r.height),
      route: replay?.route,
      hold: cue.hold,
    };
  }

  timeToPress(cue: Cue) {
    return this.view.sim.timeToPress(this.goal(cue));
  }

  /** Кнопка реагирует при начале наклона. Навигация ждёт реального касания острия. */
  async tap(cue: Cue, waitBetween = false): Promise<boolean> {
    const slide = activeSlide();
    const delay = this.lastPress + CURSOR.between - performance.now();
    if (waitBetween && delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
    if (cue.signal?.aborted || !slide?.hasAttribute("data-active") || !slide.isConnected || !this.stage.isConnected) return false;
    this.cancel?.();
    this.shift = undefined;
    clearTimeout(this.hideTimer);
    this.waiting = this.carry = false;
    this.show();
    const view = this.view;
    const sim = view.sim;
    const goal = this.goal(cue);
    const anchor = this.rect(cue.box());
    const words = cue.words?.trim();
    const say = words === "Альфа-Интеллект" ? undefined : words;
    const linger = say ? CURSOR.say.tail + CURSOR.say.morph - CURSOR.press : CURSOR.hold + CURSOR.release + CURSOR.linger;
    return new Promise<boolean>((resolve) => {
      const clear = () => {
        cue.signal?.removeEventListener("abort", cancel);
        this.cancel = undefined;
        this.follow = undefined;
        sim.onDip = () => {};
        view.onPress = () => {};
        view.onRest = () => {};
      };
      const cancel = () => {
        clear();
        sim.place(sim.pos, sim.heading);
        view.endSequence();
        this.hide();
        resolve(false);
      };
      this.cancel = cancel;
      cue.signal?.addEventListener("abort", cancel, { once: true });
      this.follow = () => {
        if (!slide.isConnected || !slide.hasAttribute("data-active")) return cancel();
        const r = this.rect(cue.box());
        const dx = r.left + r.width / 2 - (anchor.left + anchor.width / 2);
        const dy = r.top + r.height / 2 - (anchor.top + anchor.height / 2);
        if (dx || dy) {
          sim.translate(dx, dy);
          Object.assign(anchor, r);
        }
      };
      sim.onDip = () => {
        if (!cue.hold) this.follow = undefined;
        cue.onDip?.();
      };
      view.onPress = () => {
        this.lastPress = performance.now();
        if (!cue.hold) clear();
        this.waiting = !!cue.keep;
        // Финальный клик завершает отъезд уже поверх следующего экрана.
        this.carry = !cue.keepLabel && !cue.hold;
        view.onRest = () => {
          clear();
          // После отпускания отступаем вдоль оси стрелки. Ползунок сначала доезжает до конца.
          if (!this.shift) {
            const distance = 34 * sim.tuning.size;
            this.moveBy(-Math.cos(sim.heading) * distance, -Math.sin(sim.heading) * distance, 300);
          }
          if (!cue.keepLabel) {
            this.hideTimer = window.setTimeout(() => {
              this.carry = false;
              this.waiting = false;
              this.hide();
            }, cue.keep ? 12000 : linger - CURSOR.hold);
          }
        };
        resolve(true);
      };
      view.go({ goal, say, linger: cue.keepLabel ? Infinity : (linger / 1000) + (cue.hold ?? 0) });
    });
  }

  /** Отъезд от окна и сопровождение карточки без дополнительного клика. */
  moveBy(dx: number, dy: number, duration: number) {
    if (this.cancel || this.view.body.style.opacity === "0") return;
    const start = performance.now();
    this.view.wake(duration / 1000 + 0.1);
    let previous = 0;
    this.shift = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const progress = t * t * (3 - 2 * t);
      this.view.sim.translate(dx * (progress - previous), dy * (progress - previous));
      previous = progress;
      if (t >= 1) this.shift = undefined;
    };
  }

  park(avoid: HTMLElement, gap: number) {
    const a = this.rect(avoid.getBoundingClientRect());
    const { arrow, pill } = this.view;
    const parts = [arrow, pill].map((el) => this.rect(el.getBoundingClientRect()));
    const left = Math.min(...parts.map((p) => p.left));
    const right = Math.max(...parts.map((p) => p.left + p.width));
    if (right < a.left || left > a.left + a.width ||
        parts.every((p) => p.top + p.height < a.top || p.top > a.top + a.height)) return;
    const dx = a.left - gap >= right - left ? a.left - gap - right : a.left + a.width + gap - left;
    this.moveBy(dx, 0, 400);
  }

  leaveScreen() {
    this.cancel?.();
    if (this.carry) {
      this.carry = false;
      return;
    }
    clearTimeout(this.hideTimer);
    this.waiting = false;
    this.shift = undefined;
    this.view.onRest = () => {};
    this.hide();
    this.view.endSequence();
  }

  destroy() {
    this.leaveScreen();
    clearTimeout(this.hideTimer);
    this.view.destroy();
  }
}

let current: CursorController | null = null;
export const prototypeCursor = () => current;

export function mountCursor(stage: HTMLElement) {
  const instance = new CursorController(stage);
  current = instance;
  return () => {
    instance.destroy();
    if (current === instance) current = null;
  };
}
