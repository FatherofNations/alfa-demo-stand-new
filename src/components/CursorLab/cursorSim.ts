/**
 * Физика курсора: тело с массой, которое тянет за собой невидимая «рука».
 *
 * Рука едет к цели как настоящая — плавный разгон, длинное торможение, время по закону Фиттса
 * (дальше и мельче цель — дольше). Курсор привязан к ней пружиной: отстаёт на разгоне, чуть
 * проезжает цель и возвращается. Путь начинается туда, куда уже смотрит нос, и входит в цель
 * по направлению к ней, поэтому курсор огибает дугой, а не скользит боком.
 *
 * Здесь только числа — без DOM. Единицы: дизайн-px, секунды, радианы.
 */

export type CursorTuning = {
  /** Темп: 1 — спокойный человеческий */
  speed: number;
  /** Масса: тяжелее — позже срывается, дольше тормозит, медленнее крутится */
  weight: number;
  /** Инерция 0…1: насколько курсор проезжает цель и качается, прежде чем встать */
  inertia: number;
  /** Изгиб пути: 0 — по прямой, 1 — естественная дуга */
  bend: number;
  /** Плавность разворота: больше — мягче и дольше поворачивает нос */
  turn: number;
  /** Наклон носом в интерфейс при нажатии, градусы */
  dip: number;
  /** Радиус розовой волны, дизайн-px */
  wave: number;
  /** Масштаб стрелки относительно исходного SVG из макета */
  size: number;
};

export const DEFAULT_TUNING: CursorTuning = {
  speed: 1,
  weight: 1,
  inertia: 0.6,
  bend: 1,
  turn: 1,
  dip: 44,
  wave: 150,
  size: 1.25,
};

type Vec = { x: number; y: number };
type Bounds = { w: number; h: number };
export type Goal = Vec & {
  /** Меньшая сторона элемента: по мелким целям целимся дольше */
  reach: number;
  /** Перетаскивание: сколько секунд держать нажатие после касания. */
  hold?: number;
  /** Запись руки, если ведущий задал индивидуальный путь. */
  route?: Vec[];
  /** Видимая часть экрана, если курсор летит внутри плеера. */
  bounds?: Bounds;
};

export type Phase = "rest" | "fly" | "aim" | "windup" | "dip" | "hold";

/** От центра масс до точки касания, дизайн-px при size = 1 */
export const NOSE = 21;
const PRESS_TRAVEL = 4;
const DEG = Math.PI / 180;
const STEP = 1 / 480;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Угол в (−π, π] */
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Мягкий предел: около нуля почти 1:1, дальше упирается в max */
const soft = (v: number, max: number) => max * Math.tanh(v / max);

type Flight = {
  p: [Vec, Vec, Vec, Vec];
  duration: number;
  /** Сколько нос доворачивает на месте, прежде чем тело поедет */
  lead: number;
  /** Начальная скорость руки в долях пути за duration: цель сменили на лету */
  v0: number;
  end: number;
  /** Для цели под самой стрелкой поворачиваемся от текущего угла, без петли. */
  pivotFrom?: number;
};

type Glide = { dx: number; dy: number; duration: number; elapsed: number };

const bezier = ([a, b, c, d]: Flight["p"], s: number): Vec => {
  const u = 1 - s;
  const k = [u * u * u, 3 * u * u * s, 3 * u * s * s, s * s * s];
  return { x: k[0] * a.x + k[1] * b.x + k[2] * c.x + k[3] * d.x, y: k[0] * a.y + k[1] * b.y + k[2] * c.y + k[3] * d.y };
};

/** Проверяем саму дугу, а не её управляющие точки — они могут быть за экраном. */
function fits(p: Flight["p"], bounds: Bounds, pad: number) {
  for (let i = 1; i < 24; i++) {
    const { x, y } = bezier(p, i / 24);
    if (Math.min(x, bounds.w - x, y, bounds.h - y) < pad) return false;
  }
  return true;
}

/** Если за остриём не хватает места, доворачиваем ровно настолько, чтобы хвост остался в кадре. */
function approach(angle: number, goal: Goal, nose: number) {
  if (!goal.bounds) return angle;
  const { w, h } = goal.bounds;
  const avoid = (space: number, normal: number) => {
    if (space >= 2 * nose) return;
    const minAngle = Math.acos(clamp((space - nose) / nose, -1, 1));
    const diff = wrap(angle - normal);
    if (Math.abs(diff) < minAngle) angle += (diff < 0 ? -minAngle : minAngle) - diff;
  };
  avoid(goal.x, 0);
  avoid(w - goal.x, Math.PI);
  avoid(goal.y, Math.PI / 2);
  avoid(h - goal.y, -Math.PI / 2);
  return angle;
}

const tangent = ([a, b, c, d]: Flight["p"], s: number) => {
  const u = 1 - s;
  const k = [u * u, 2 * u * s, s * s];
  return Math.atan2(
    k[0] * (b.y - a.y) + k[1] * (c.y - b.y) + k[2] * (d.y - c.y),
    k[0] * (b.x - a.x) + k[1] * (c.x - b.x) + k[2] * (d.x - c.x),
  );
};

/** Доля пути руки: минимум рывка, торможение длиннее разгона */
const progress = (t: number, v0: number) => {
  const raw = clamp(t, 0, 1);
  if (v0 > 0) {
    const k = raw * raw * raw;
    return clamp(k * (10 - 15 * raw + 6 * raw * raw) + v0 * (raw - 6 * k + 8 * k * raw - 3 * k * raw * raw), 0, 1);
  }
  const w = raw ** 0.86;
  return w * w * w * (10 - 15 * w + 6 * w * w);
};

export class CursorSim {
  tuning: CursorTuning;
  phase: Phase = "rest";
  /** Центр масс и его скорость */
  pos: Vec;
  vel: Vec = { x: 0, y: 0 };
  /** Куда смотрит нос (без сворачивания в ±180° — чтобы крутился кратчайшим путём) */
  heading: number;
  spin = 0;
  /** Наклон носом вниз (+) / вверх (−) и крен на повороте */
  pitch = 0;
  roll = 0;
  /** Высота над интерфейсом */
  lift = 0;
  goal: Goal | null = null;
  /** Нажатие: нос коснулся интерфейса */
  onPress: (at: Vec) => void = () => {};
  onDip: () => void = () => {};
  onRest: () => void = () => {};

  private pitchVel = 0;
  private press = 0;
  private rollVel = 0;
  private liftVel = 0;
  private hand: Vec;
  private aim: number;
  private flight: Flight | null = null;
  private glide?: Glide;
  private clock = 0;
  private rest = 0;

  constructor(tuning: CursorTuning, pos: Vec, heading: number) {
    this.tuning = tuning;
    this.pos = { ...pos };
    this.hand = { ...pos };
    this.heading = heading;
    this.aim = heading;
  }

  get nose() {
    return NOSE * this.tuning.size;
  }

  private alongHeading(distance: number): Vec {
    return { x: this.pos.x + distance * Math.cos(this.heading), y: this.pos.y + distance * Math.sin(this.heading) };
  }

  /** До нажатия остриё чуть не доходит до цели. При наклоне проходит оставшийся путь. */
  get tip(): Vec {
    const gap = PRESS_TRAVEL * this.tuning.size * (1 - smooth(0, 1, this.press));
    return this.alongHeading(this.nose - gap);
  }

  get speed() {
    return Math.hypot(this.vel.x, this.vel.y);
  }

  /** План полёта для отладки: точки кривой */
  path(samples = 40): Vec[] {
    const f = this.flight;
    return f ? Array.from({ length: samples + 1 }, (_, i) => bezier(f.p, i / samples)) : [];
  }

  /** Отправить курсор к цели; можно прямо на лету — доедет дугой, без остановки */
  go(goal: Goal) {
    const { speed: tempo, weight, bend } = this.tuning;
    if (this.glide) {
      this.hand = { ...this.pos };
      this.glide = undefined;
    }
    this.goal = { ...goal };
    this.clock = 0;
    // Повторный клик проверяем по точке касания, даже если стрелка уже отъехала назад.
    const contact = this.alongHeading(this.nose);
    if (Math.hypot(goal.x - contact.x, goal.y - contact.y) < 3 && this.speed < 30) {
      this.hand = { x: this.pos.x + goal.x - contact.x, y: this.pos.y + goal.y - contact.y };
      this.flight = null;
      this.phase = "aim";
      return;
    }
    const chord = Math.atan2(goal.y - this.pos.y, goal.x - this.pos.x);
    const moving = this.speed > 80;
    const range = Math.hypot(goal.x - this.pos.x, goal.y - this.pos.y);
    const pivot = !moving && !goal.route && range < 2 * this.nose;
    const facing = moving ? Math.atan2(this.vel.y, this.vel.x) : this.heading;
    const off = wrap(facing - chord);
    // Уезжаем туда, куда смотрим, но не дальше ~65° от прямой: остальное нос доворачивает на месте.
    // Смотрим уже точно на цель — всё равно лёгкая дуга, рука не чертит по линейке
    const natural = 9 * DEG * (Math.cos(chord) >= 0 ? -1 : 1) * (1 - smooth(0, 50 * DEG, Math.abs(off)));
    const out = (soft(off, 65 * DEG) + natural) * bend;
    const from = moving ? { ...this.pos } : { ...this.hand };
    const curve = (angle: number) => {
      // Чем круче начальный разворот, тем прямее вход в цель.
      const direction = pivot
        ? this.heading + wrap(chord - this.heading) * smooth(0.5 * this.nose, 2 * this.nose, range)
        : chord - angle * (0.42 - 0.24 * smooth(40 * DEG, 150 * DEG, Math.abs(off)));
      const end = approach(direction, goal, this.nose);
      const stop = { x: goal.x - this.nose * Math.cos(end), y: goal.y - this.nose * Math.sin(end) };
      const dist = Math.hypot(stop.x - from.x, stop.y - from.y);
      const start = pivot ? Math.atan2(stop.y - from.y, stop.x - from.x) : chord + angle;
      const arrival = pivot ? start : end;
      const a = dist * 0.36;
      const b = dist * 0.4;
      const p: Flight["p"] = [
        from,
        { x: from.x + a * Math.cos(start), y: from.y + a * Math.sin(start) },
        { x: stop.x - b * Math.cos(arrival), y: stop.y - b * Math.sin(arrival) },
        stop,
      ];
      return { p, dist, a, start, end };
    };
    let path = curve(out);
    // У края заранее уменьшаем изгиб до наибольшего, при котором ещё есть место для стрелки.
    // В свободной части экрана траектория точно такая же, как в Playground.
    const pad = this.nose + PRESS_TRAVEL * this.tuning.size;
    if (goal.bounds && !goal.route && !pivot && !fits(path.p, goal.bounds, pad)) {
      let low = 0, high = 1;
      path = curve(0);
      for (let i = 0; i < 6; i++) {
        const mid = (low + high) / 2;
        const candidate = curve(mid * out);
        if (fits(candidate.p, goal.bounds, pad)) {
          low = mid;
          path = candidate;
        } else high = mid;
      }
    }
    const { p, dist, a, start, end } = path;
    if (goal.route && goal.route.length > 1) {
      // Запись заканчивается в точке касания, а рука ведёт центр стрелки.
      const stop = p[3];
      const last = goal.route.length - 1;
      this.goal.route = goal.route.map((p, i) => ({
        x: p.x + (stop.x - goal.x) * (i / last),
        y: p.y + (stop.y - goal.y) * (i / last),
      }));
    }
    const duration = ((0.27 + 0.105 * Math.log2(dist / Math.max(goal.reach, 28) + 1)) * weight ** 0.22) / tempo;
    this.flight = {
      p,
      duration,
      lead: moving || pivot ? 0 : (0.26 * Math.abs(wrap(start - this.heading))) / Math.PI / tempo,
      v0: moving && a > 0 ? clamp((this.speed * duration) / (3 * a), 0, 2.2) : 0,
      end,
      pivotFrom: pivot ? this.heading : undefined,
    };
    if (moving) this.hand = { ...from };
    this.phase = "fly";
  }

  /** Поставить на место без движения */
  place(pos: Vec, heading: number) {
    Object.assign(this, { pos: { ...pos }, hand: { ...pos }, vel: { x: 0, y: 0 }, heading, aim: heading, spin: 0 });
    this.flight = null;
    this.glide = undefined;
    this.goal = null;
    this.press = 0;
    this.pitch = this.roll = this.lift = this.pitchVel = this.rollVel = this.liftVel = 0;
    this.phase = "rest";
  }

  /** Перемещение системы координат вслед за движущейся целью, в том числе при перетаскивании. */
  translate(dx: number, dy: number) {
    const shift = (p: Vec) => { p.x += dx; p.y += dy; };
    shift(this.pos);
    shift(this.hand);
    if (this.goal) {
      shift(this.goal);
      this.goal.route?.forEach(shift);
    }
    this.flight?.p.forEach(shift);
  }

  /** До касания перестраивается только конец дуги. При перетаскивании остриё уже держит ползунок. */
  followTarget(dx: number, dy: number) {
    const f = this.flight;
    const g = this.goal;
    if (this.phase === "hold") {
      // При перетаскивании ползунка корпус чуть кренится за рукой, остриё не отрывается.
      const side = -dx * Math.sin(this.heading) + dy * Math.cos(this.heading);
      this.rollVel += soft(side, this.nose) * 0.05;
    }
    if (!g || this.phase !== "fly" || !f) return this.translate(dx, dy);
    g.x += dx;
    g.y += dy;
    for (const point of [f.p[2], f.p[3]]) {
      point.x += dx;
      point.y += dy;
    }
    g.route?.forEach((point, i, route) => {
      const t = smooth(0, route.length - 1, i);
      point.x += dx * t;
      point.y += dy * t;
    });
  }

  get gliding() {
    return !!this.glide;
  }

  /** Отпускание и отъезд без нового нажатия. Двигаем руку, чтобы тело, тень и реплика
   *  реагировали на ускорение так же, как при подлёте. Направление носа сохраняется. */
  glideBy(dx: number, dy: number, seconds: number) {
    this.glide = { dx, dy, duration: seconds, elapsed: 0 };
  }

  /** Для сцен с фиксированным временем касания заранее проигрываем тот же подлёт без отрисовки. */
  timeToPress(goal: Goal) {
    const probe = new CursorSim(this.tuning, this.pos, this.heading);
    probe.go(goal);
    let seconds = 0;
    while (probe.phase !== "hold" && seconds < 4) {
      probe.step(STEP);
      seconds += STEP;
    }
    return seconds;
  }

  advance(seconds: number) {
    this.rest += seconds;
    while (this.rest >= STEP) {
      this.rest -= STEP;
      this.step(STEP);
    }
  }

  private step(dt: number) {
    const { weight, inertia, turn, dip, speed: tempo } = this.tuning;
    this.clock += dt;
    const f = this.flight;

    // ── рука и куда смотреть ──
    if (this.phase === "rest" && this.glide) {
      const g = this.glide;
      const delta = progress((g.elapsed + dt) / g.duration, 0) - progress(g.elapsed / g.duration, 0);
      this.hand.x += g.dx * delta;
      this.hand.y += g.dy * delta;
      g.elapsed += dt;
      if (g.elapsed >= g.duration) this.glide = undefined;
    }
    if (f && this.phase === "fly") {
      const t = (this.clock - f.lead) / f.duration;
      const route = this.goal?.route;
      if (route && route.length > 1) {
        const index = clamp(t, 0, 1) * (route.length - 1);
        const i = Math.min(Math.floor(index), route.length - 2);
        const a = route[i], b = route[i + 1];
        this.hand = { x: a.x + (b.x - a.x) * (index - i), y: a.y + (b.y - a.y) * (index - i) };
      } else {
        this.hand = bezier(f.p, progress(t, f.v0));
      }
      // нос смотрит чуть вперёд по пути — сначала поворачивает голову, потом едет
      const ahead = progress(t + 0.07 / f.duration, f.v0);
      let want = tangent(f.p, clamp(ahead, 0.001, 0.999));
      // на подлёте целится в сам элемент, даже если тело снесло с дуги
      const g = this.goal;
      if (f.pivotFrom !== undefined) {
        want = f.pivotFrom + wrap(f.end - f.pivotFrom) * ahead;
      } else if (g) {
        const dx = g.x - this.pos.x;
        const dy = g.y - this.pos.y;
        const near = smooth(0.55, 0.95, ahead) * smooth(this.nose * 0.5, this.nose, Math.hypot(dx, dy));
        want += wrap(Math.atan2(dy, dx) - want) * near;
      }
      this.aim += wrap(want - this.aim);
    }

    // ── тело на пружине за рукой ──
    const w = (21 * tempo ** 0.5) / Math.sqrt(weight);
    const z = 1.02 - inertia * 0.62;
    const ax = w * w * (this.hand.x - this.pos.x) - 2 * z * w * this.vel.x;
    const ay = w * w * (this.hand.y - this.pos.y) - 2 * z * w * this.vel.y;
    this.vel.x += ax * dt;
    this.vel.y += ay * dt;
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;

    // ── разворот: у тела есть момент инерции, нос разгоняется и тормозит плавно ──
    const wt = (14 * tempo ** 0.5) / (Math.sqrt(weight) * turn);
    const zt = 1 - inertia * 0.4;
    this.spin += (wt * wt * (this.aim - this.heading) - 2 * zt * wt * this.spin) * dt;
    this.heading += this.spin * dt;

    // ── наклоны: на разгоне нос приподнят, на торможении клюёт, на дуге — крен ──
    const cos = Math.cos(this.heading);
    const sin = Math.sin(this.heading);
    const forward = ax * cos + ay * sin;
    const side = -ax * sin + ay * cos;
    let pitchTo = soft(-forward * 0.0016, 16) * DEG;
    let wp = 24;
    let zp = 0.8;
    if (this.phase === "windup") pitchTo = -0.22 * dip * DEG;
    const pressed = this.phase === "dip" || this.phase === "hold";
    if (pressed) {
      pitchTo = dip * DEG;
      wp = 44;
      zp = 0.85;
    }
    if (this.phase === "rest") {
      wp = 22;
      zp = 0.5;
    }
    this.pitchVel += (wp * wp * (pitchTo - this.pitch) - 2 * zp * wp * this.pitchVel) * dt;
    this.pitch += this.pitchVel * dt;
    const rollTo = soft(side * 0.003, 26) * DEG;
    this.rollVel += (18 * 18 * (rollTo - this.roll) - 2 * 0.8 * 18 * this.rollVel) * dt;
    this.roll += this.rollVel * dt;

    // Ход вперёд вместе с наклоном, вдвое более мягкий возврат с отпусканием.
    this.press = clamp(this.press + (pressed ? dt / 0.06 : -dt / 0.12), 0, 1);

    // ── высота: в полёте приподнимается, при нажатии ложится на интерфейс ──
    const liftTo = pressed ? -3 : this.phase === "windup" ? 5 : 9 * Math.tanh(this.speed / 900);
    const wl = pressed ? 40 : 14;
    this.liftVel += (wl * wl * (liftTo - this.lift) - 2 * 0.85 * wl * this.liftVel) * dt;
    this.lift += this.liftVel * dt;

    this.next(tempo);
  }

  private enter(phase: Phase) {
    this.phase = phase;
    this.clock = 0;
  }

  private next(tempo: number) {
    const t = this.clock * tempo;
    switch (this.phase) {
      case "fly": {
        const f = this.flight;
        const g = this.goal;
        if (!f || !g) return this.enter("rest");
        const after = this.clock - f.lead - f.duration;
        if (after < 0) return;
        const contact = this.alongHeading(this.nose);
        // замах начинается, пока тело ещё доседает: к касанию оно уже стоит
        const still =
          Math.hypot(contact.x - g.x, contact.y - g.y) < 5 &&
          this.speed < 110 &&
          Math.abs(this.aim - this.heading) < 0.08 &&
          Math.abs(this.spin) < 1.2;
        if (still || after > 0.8) {
          this.aim += wrap(f.end - this.aim);
          this.enter("aim");
        }
        return;
      }
      case "aim":
        if (t > 0.04) this.enter("windup");
        return;
      case "windup":
        if (t > 0.09) {
          this.enter("dip");
          this.onDip();
        }
        return;
      case "dip":
        if (this.press === 1 && (this.pitch >= this.tuning.dip * DEG * 0.8 || this.clock > 0.2)) {
          this.enter("hold");
          if (this.goal) this.onPress(this.tip);
        }
        return;
      case "hold":
        if (this.clock > (this.goal?.hold ?? 0.09 / tempo)) {
          this.enter("rest");
          this.onRest();
        }
    }
  }
}
