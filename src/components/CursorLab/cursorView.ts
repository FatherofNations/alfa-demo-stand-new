import { asset } from "@/lib/basePath";
import { CursorSim, DEFAULT_TUNING, NOSE, type CursorTuning, type Goal } from "./cursorSim";

/**
 * Как курсор выглядит: стрелка-дротик в настоящей перспективе, её тень, плашка с репликой и
 * розовая волна от нажатия. Движение считает CursorSim, здесь — только положение слоёв.
 *
 * Стрелка нарисована вдвое крупнее и уменьшена — не мылится в 3D.
 * Волна и отладочная траектория рисуются под стрелкой на одном canvas.
 * Координаты — дизайн-px (rem) внутри сцены.
 */

/** Figma 7511:193349. SVG экспортирован остриём вправо, включая обводку. */
const ARROW = `url("${asset("/svg/cursor-lab/arrow.svg")}") center / 100% 100% no-repeat`;
const BOX = { w: 29.4432, h: 29.7169 };
const TIP = { x: BOX.w, y: 15.5089 };
const INITIAL_HEADING = -149.2 * Math.PI / 180;
const RASTER = 2;
const CAMERA = 62;
const PRESS_PERSPECTIVE = 0.7;

const PILL_H = 52;
const PILL_GAP = 12;
/** Сколько фраза держится после нажатия, с */
const SAY_TAIL = 1.1;
const WAVE_DURATION = 0.9;
type Wave = { x: number; y: number; radius: number; start: number };

const layer = (style: Partial<CSSStyleDeclaration>) => {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, { position: "absolute", left: "0", top: "0", pointerEvents: "none", ...style });
  return el;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;

export type CursorTarget = { el?: HTMLElement; point?: { x: number; y: number }; goal?: Goal; say?: string; linger?: number };

export type CursorLabel = {
  element: HTMLElement;
  height: number;
  setText: (text: string, instant: boolean) => void;
  tick: (now: number) => void;
};

export class CursorView {
  readonly sim: CursorSim;
  /** Замедление времени: 1 — как есть */
  timeScale = 1;
  showPath = false;
  onPress: (target: CursorTarget) => void = () => {};
  onRest: () => void = () => {};
  beforeFrame?: (now: number) => void;
  bounds?: { w: number; h: number };

  private stage: HTMLElement;
  readonly arrow: HTMLElement;
  private pressMix = 0;
  private shadow: HTMLElement;
  readonly pill: HTMLElement;
  private label?: CursorLabel;
  private words?: HTMLElement;
  private overlay: HTMLCanvasElement;
  readonly body = layer({ inset: "0" });
  private waves: Wave[] = [];
  private target: CursorTarget | null = null;
  private raf = 0;
  private last = 0;
  private time = 0;
  private animateUntil = 0;
  // плашка висит на хвосте: x, y — сдвиг от центра масс, на пружине — при развороте обтекает
  // стрелку, на скорости чуть отстаёт, но не отрывается
  private say = { x: 0, y: 0, vx: 0, vy: 0, scale: 0, vs: 0, width: 0, until: 0 };
  private marks: { x: number; y: number; press?: boolean }[] = [];
  private plan: { x: number; y: number }[] = [];

  constructor(stage: HTMLElement, tuning: CursorTuning = DEFAULT_TUNING, label?: CursorLabel) {
    this.stage = stage;
    this.label = label;
    const { w, h } = this.size();
    this.sim = new CursorSim(tuning, { x: w * 0.5, y: h * 0.62 }, INITIAL_HEADING);
    this.overlay = document.createElement("canvas");
    Object.assign(this.overlay.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none" });

    const dart = { width: `${BOX.w * RASTER}rem`, height: `${BOX.h * RASTER}rem`, transformOrigin: "0 0", willChange: "transform" };
    this.shadow = layer({ ...dart, willChange: "transform, opacity", filter: `blur(${4 * RASTER}rem)` });
    this.shadow.append(layer({ inset: "0", background: "#5A1030", mask: ARROW, webkitMask: ARROW }));
    this.arrow = layer({ ...dart, background: ARROW });
    this.pill = label?.element ?? layer({
      display: "flex",
      alignItems: "center",
      height: `${PILL_H}rem`,
      padding: "0 24rem",
      borderRadius: "70rem",
      background: "linear-gradient(90deg, #F03637 0%, #E850A9 100%)",
      boxShadow:
        "inset 0 4rem 10rem rgba(255,255,255,.65), inset 0 -5rem 4rem rgba(223,254,85,.25), 0 6rem 14rem rgba(232,64,106,.28), 0 2rem 4rem rgba(0,0,0,.12)",
      color: "#fff",
      font: "500 16rem/24rem var(--font-ui)",
      letterSpacing: "-0.24rem",
      whiteSpace: "nowrap",
      opacity: "0",
      willChange: "transform, opacity",
    });
    if (!label) {
      this.words = document.createElement("span");
      this.pill.append(this.words);
    }
    this.body.append(this.shadow, this.pill, this.arrow);
    stage.append(this.overlay, this.body);

    this.sim.onPress = (at) => {
      const radius = this.sim.tuning.wave;
      if (radius > 0) this.waves.push({ ...this.visibleTip(at), radius, start: this.time });
      this.marks.push({ ...at, press: true });
      if (this.say.until) this.say.until = this.time + (this.target?.linger ?? SAY_TAIL);
      if (this.target?.el) this.push(this.target.el, at);
      if (this.target) this.onPress(this.target);
    };
    this.sim.onRest = () => this.onRest();
    this.draw();
    this.wake();
  }

  set tuning(value: CursorTuning) {
    this.sim.tuning = value;
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.overlay.remove();
    this.body.remove();
  }

  /** Плашка, ожидающая ещё одного шага, не должна оставаться при выходе из цепочки. */
  endSequence() {
    if (this.say.until === Infinity) this.say.until = 0;
  }

  /** В паузах стенда оставляем последний кадр без непрерывного пересчёта физики. */
  wake(seconds = 1) {
    this.animateUntil = Math.max(this.animateUntil, this.time + seconds);
    if (!this.raf) {
      this.last = 0;
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  go(target: CursorTarget) {
    const goal = this.locate(target);
    if (!goal) return;
    this.wake();
    this.target = target;
    this.marks = [];
    this.sim.go(goal);
    if (!this.label) this.plan = this.sim.path();
    if (target.say) {
      if (this.label) this.label.setText(target.say, this.say.scale < 0.05);
      else if (this.words) this.words.textContent = target.say;
      this.say.width = this.pill.offsetWidth / rem();
      // ещё не показана — появляется у хвоста, а не прилетает из прошлого места
      if (this.say.scale < 0.05) Object.assign(this.say, this.pillSpot(), { vx: 0, vy: 0 });
      this.say.until = Infinity;
    } else this.say.until = 0;
  }

  /** Окно изменили — цель могла уехать */
  resize() {
    const goal = this.target && this.locate(this.target);
    if (goal && this.sim.phase === "fly") this.sim.go(goal);
    const { w, h } = this.size();
    const { x, y } = this.sim.pos;
    if (this.sim.phase === "rest" && (x > w || y > h)) this.sim.place({ x: Math.min(x, w - 60), y: Math.min(y, h - 60) }, this.sim.heading);
  }

  private size() {
    if (this.bounds) return this.bounds;
    const k = rem();
    return { w: this.stage.clientWidth / k, h: this.stage.clientHeight / k };
  }

  private locate({ el, point, goal }: CursorTarget): Goal | null {
    if (goal) return goal;
    if (point) return { ...point, reach: 60 };
    if (!el) return null;
    const k = rem();
    const s = this.stage.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return {
      x: (r.left + r.width / 2 - s.left) / k,
      y: (r.top + r.height / 2 - s.top) / k,
      reach: Math.min(r.width, r.height) / k,
    };
  }

  private frame = (now: number) => {
    // вкладка спала — не догоняем пропущенное
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) * this.timeScale : 0;
    this.last = now;
    this.time += dt;
    this.beforeFrame?.(now);
    this.sim.advance(dt);
    // Плавно отдаляем камеру во время замаха, возвращаем при отпускании.
    const { phase } = this.sim;
    const pressing = phase === "windup" || phase === "dip" || phase === "hold";
    this.pressMix = clamp(this.pressMix + (pressing ? 1 : -1) * dt / 0.06, 0, 1);
    if (this.say.until > this.time || this.say.scale > 0.001 || Math.abs(this.say.vs) > 0.001) {
      if (this.label) {
        this.label.tick(now);
        this.say.width = this.pill.offsetWidth / rem();
      }
      this.movePill(dt);
    } else {
      this.say.scale = this.say.vs = 0;
    }
    this.draw();
    const idle = this.sim.phase === "rest" && !this.waves.length && !this.say.scale && this.time >= this.animateUntil;
    this.raf = this.label && idle ? 0 : requestAnimationFrame(this.frame);
  };

  /** Центр плашки: позади хвоста, по ту сторону, откуда курсор летит; не вылезает за сцену */
  private pillSpot() {
    const { sim, say } = this;
    const { w, h } = this.size();
    const cos = Math.cos(sim.heading);
    const sin = Math.sin(sim.heading);
    const back = NOSE * sim.tuning.size * 0.5;
    const hx = say.width / 2;
    const hy = (this.label?.height ?? PILL_H) / 2;
    // плавное «сбоку/сверху»: при развороте носа плашка обтекает хвост, а не перескакивает
    const sx = -Math.tanh(cos * 2.4);
    let sy = -Math.tanh(sin * 2.4);
    const x = sim.pos.x - cos * back + sx * (hx + PILL_GAP);
    const inside = clamp(x, hx + 12, w - hx - 12);
    // у края места сбоку нет — уходит выше или ниже стрелки, чтобы не накрыть её
    const squeezed = clamp(Math.abs(inside - x) / 40, 0, 1);
    const sign = sim.pos.y < h / 2 ? 1 : -1;
    sy += ((sy === 0 || Math.abs(sy) < 0.5 ? sign : Math.sign(sy)) - sy) * squeezed;
    const y = sim.pos.y - sin * back + sy * (hy + PILL_GAP);
    const top = hy + 12;
    const bottom = h - hy - 12;
    const fit = y < top ? sim.pos.y + hy + PILL_GAP * 2.4 : y > bottom ? sim.pos.y - hy - PILL_GAP * 2.4 : y;
    return { x: inside - sim.pos.x, y: fit - sim.pos.y };
  }

  private movePill(dt: number) {
    const { say } = this;
    const open = say.until > this.time;
    const to = this.pillSpot();
    const { vel } = this.sim;
    const drag = Math.tanh(this.sim.speed / 1400) * 16;
    const fast = this.sim.speed || 1;
    to.x -= (vel.x / fast) * drag;
    to.y -= (vel.y / fast) * drag;
    for (let left = dt; left > 0; left -= 1 / 240) {
      const step = Math.min(left, 1 / 240);
      const w = 19;
      say.vx += (w * w * (to.x - say.x) - 2 * 0.78 * w * say.vx) * step;
      say.vy += (w * w * (to.y - say.y) - 2 * 0.78 * w * say.vy) * step;
      say.x += say.vx * step;
      say.y += say.vy * step;
      const ws = open ? 20 : 24;
      say.vs += (ws * ws * ((open ? 1 : 0) - say.scale) - 2 * (open ? 0.62 : 1) * ws * say.vs) * step;
      say.scale += say.vs * step;
    }
  }

  /** При разворотах у края дуга может выходить за экран. Оставляем стрелку в поле зрения. */
  private visibleTip(tip: { x: number; y: number }) {
    if (!this.bounds) return tip;
    const { w, h } = this.bounds;
    const { x, y } = this.sim.pos;
    const margin = 14 * this.sim.tuning.size;
    return {
      x: tip.x + (clamp(x, margin, w - margin) - x),
      y: tip.y + (clamp(y, margin, h - margin) - y),
    };
  }

  private draw() {
    const { sim, say } = this;
    const { size } = sim.tuning;
    const tip = this.visibleTip(sim.tip);
    const nose = sim.nose;
    // В CSS сила перспективы равна 1 / расстояние до камеры.
    const camera = (CAMERA * size) / (1 - (1 - PRESS_PERSPECTIVE) * this.pressMix);
    // Компенсируем укорочение в перспективе: положение острия задаёт ход нажатия в CursorSim.
    const z = nose * Math.sin(sim.pitch);
    const projection = camera / (camera - sim.lift + z * Math.cos(sim.roll));
    const reachX = nose * Math.cos(sim.pitch) * projection;
    const reachY = z * Math.sin(sim.roll) * projection;
    const k = size / RASTER;
    const local = `scale(${k}) translate(${-TIP.x * RASTER}rem, ${-TIP.y * RASTER}rem)`;
    this.arrow.style.transform =
      `translate(${tip.x}rem, ${tip.y}rem) rotate(${sim.heading}rad) translate(${-reachX}rem, ${-reachY}rem) perspective(${camera}rem) ` +
      `translateZ(${sim.lift}rem) rotateX(${sim.roll}rad) rotateY(${sim.pitch}rad) translateX(${nose}rem) ${local}`;

    // тень: чем выше курсор, тем дальше и бледнее; при нажатии сходится под остриём
    const high = 7 + Math.max(0, sim.lift) * 1.3 - clamp(sim.pitch, 0, 0.8) * 6;
    this.shadow.style.transform =
      `translate(${tip.x + high * 0.25}rem, ${tip.y + high}rem) rotate(${sim.heading}rad) ` +
      `scale(${Math.cos(sim.pitch)}, ${Math.cos(sim.roll)}) ${local}`;
    this.shadow.style.opacity = `${clamp(0.42 - high * 0.012, 0.12, 0.42)}`;

    const s = Math.max(0, say.scale);
    // раскрывается от хвоста стрелки, на ходу чуть кренится за движением
    const ox = clamp(-say.x, -say.width / 2, say.width / 2) * (1 - s);
    const hy = (this.label?.height ?? PILL_H) / 2;
    const oy = clamp(-say.y, -hy, hy) * (1 - s);
    const tilt = clamp(sim.vel.x * 0.0018, -4, 4);
    this.pill.style.transform = `translate(${sim.pos.x + say.x + ox}rem, ${sim.pos.y + say.y + oy}rem) translate(-50%, -50%) rotate(${tilt}deg) scale(${s})`;
    this.pill.style.opacity = `${clamp(s * 1.6, 0, 1)}`;

    this.drawOverlay();
  }

  /** Гребень проходит через поле точек. Сами точки слегка расходятся, но не растут с радиусом. */
  private drawWave(ctx: CanvasRenderingContext2D, wave: Wave, k: number) {
    const t = (this.time - wave.start) / WAVE_DURATION;
    const travel = 1 - (1 - t) ** 2;
    const crest = wave.radius * (0.05 + 0.75 * travel);
    const spread = Math.min(36, wave.radius * (0.08 + 0.1 * travel));
    const fade = 1 - t * t * (3 - 2 * t);
    const drift = 0.8 + 0.2 * travel;

    ctx.save();
    ctx.translate(wave.x * k, wave.y * k);
    ctx.scale(k, k);
    ctx.strokeStyle = "#ff408c";
    ctx.lineCap = "round";
    // Один штрих нулевой длины с круглыми концами — одна точка.
    // Число точек в ряду постоянно, поэтому они не перескакивают между кадрами.
    const step = Math.min(4, wave.radius / 6);
    for (let row = 1; row * step < wave.radius; row++) {
      const radius = row * step * drift;
      const distance = (radius - crest) / spread;
      const profile = Math.exp(-0.5 * distance * distance);
      const edge = clamp((wave.radius - radius) / (wave.radius * 0.2), 0, 1);
      const alpha = fade * profile * edge;
      if (alpha < 0.004) continue;

      const count = Math.round(2 * Math.PI * row / 1.15);
      const gap = 2 * Math.PI * radius / count;
      ctx.setLineDash([0, gap]);
      ctx.lineDashOffset = gap * ((row * 0.618) % 1);
      ctx.lineWidth = Math.min(1.15 + 0.85 * profile, step * 0.55) * (1 - 0.22 * t);
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Элемент проседает под остриём и отпускается пружиной */
  private push(el: HTMLElement, at: { x: number; y: number }) {
    const k = rem();
    const s = this.stage.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    el.style.transformOrigin = `${at.x * k + s.left - r.left}px ${at.y * k + s.top - r.top}px`;
    const anim = el.animate(
      [
        { transform: "none", easing: "cubic-bezier(0.3, 0, 0.6, 1)" },
        { transform: "scale(0.955)", offset: 0.2 },
        { transform: "scale(0.955)", offset: 0.34, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
        { transform: "none" },
      ],
      { duration: 420 },
    );
    anim.playbackRate = this.timeScale;
  }

  private drawOverlay() {
    while (this.waves.length && this.time - this.waves[0].start >= WAVE_DURATION) this.waves.shift();
    const c = this.overlay;
    if (!this.showPath && !this.waves.length) {
      if (c.width > 1) c.width = c.height = 1;
      return;
    }
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const W = Math.round(this.stage.clientWidth * dpr);
    const H = Math.round(this.stage.clientHeight * dpr);
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
    const k = rem() * dpr;
    ctx.clearRect(0, 0, W, H);
    for (const wave of this.waves) this.drawWave(ctx, wave, k);
    if (!this.showPath) return;

    // Отладка: план пути пунктиром и след острия (чаще точки — медленнее).
    if (this.sim.phase !== "rest") this.marks.push(this.sim.tip);
    ctx.setLineDash([6 * dpr, 6 * dpr]);
    ctx.strokeStyle = "rgba(38,55,88,.28)";
    ctx.lineWidth = 1.5 * dpr;
    ctx.beginPath();
    this.plan.forEach((p, i) => (i ? ctx.lineTo(p.x * k, p.y * k) : ctx.moveTo(p.x * k, p.y * k)));
    ctx.stroke();
    ctx.fillStyle = "rgba(232,64,106,.7)";
    for (const m of this.marks) {
      ctx.beginPath();
      ctx.arc(m.x * k, m.y * k, (m.press ? 5 : 2) * dpr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
