"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { drawClickRings } from "./clickRings";
import { DEFAULT_TUNING, type CursorTuning } from "./cursorSim";
import { CursorView, type CursorTarget } from "./cursorView";
import { saveTuning, useTuning } from "./settings";
import s from "./CursorLab.module.css";

const PRESETS: { name: string; tuning: Partial<CursorTuning> }[] = [
  { name: "Лёгкий", tuning: { speed: 1.3, weight: 0.6, inertia: 0.4, turn: 0.8 } },
  { name: "Обычный", tuning: {} },
  { name: "Тяжёлый", tuning: { speed: 0.95, weight: 2.2, inertia: 0.7, turn: 1.15 } },
];

const SLIDERS: { key: keyof CursorTuning; label: string; min: number; max: number; step: number; unit?: string }[] = [
  { key: "speed", label: "Темп", min: 0.5, max: 2, step: 0.05, unit: "×" },
  { key: "weight", label: "Вес", min: 0.4, max: 4, step: 0.1 },
  { key: "inertia", label: "Инерция", min: 0, max: 1, step: 0.05 },
  { key: "bend", label: "Изгиб пути", min: 0, max: 1.6, step: 0.05 },
  { key: "turn", label: "Плавность разворота", min: 0.5, max: 2, step: 0.05 },
  { key: "dip", label: "Наклон при клике", min: 0, max: 65, step: 1, unit: "°" },
  { key: "wave", label: "Радиус волны", min: 0, max: 400, step: 10 },
  { key: "size", label: "Размер стрелки", min: 0.8, max: 2.2, step: 0.05, unit: "×" },
];

/** Порядок автопрогона: длинные и короткие переезды, развороты на 180°, вверх и вниз */
const TOUR = ["swap", "close", "tab-2", "statement", "star-4", "toggle", "next", "pdf", "excel", "bell", "tab-0", "star-5"];

const TABS = ["Сводка", "Счета", "Тарифы"];
const FORMATS = [
  { id: "pdf", name: "PDF" },
  { id: "excel", name: "Excel" },
  { id: "1c", name: "1C" },
];
const STAR =
  "M12 2.6l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.1l-5.7 3.1 1.2-6.4L2.8 9.3l6.4-.8L12 2.6z";

export function CursorLab() {
  const stage = useRef<HTMLDivElement>(null);
  const view = useRef<CursorView | null>(null);
  const tuning = useTuning();
  const [slow, setSlow] = useState(false);
  const [path, setPath] = useState(false);
  const [touring, setTouring] = useState(false);
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  const [words, setWords] = useState("");

  // состояние «интерфейса», по которому кликает курсор
  const [tab, setTab] = useState(0);
  const [auto, setAuto] = useState(false);
  const [stars, setStars] = useState(0);
  const [format, setFormat] = useState("pdf");
  const [points, setPoints] = useState(12500);
  const [page, setPage] = useState(1);
  const [unread, setUnread] = useState(true);
  const [notice, setNotice] = useState(true);
  const [ready, setReady] = useState(false);

  const act = useCallback((id?: string) => {
    if (!id) return;
    if (id.startsWith("tab-")) setTab(Number(id.slice(4)));
    else if (id.startsWith("star-")) setStars(Number(id.slice(5)));
    else if (id === "toggle") setAuto((v) => !v);
    else if (id === "swap") setPoints((v) => (v >= 2500 ? v - 2500 : 12500));
    else if (id === "next") setPage((v) => (v % 5) + 1);
    else if (id === "bell") setUnread((v) => !v);
    else if (id === "close") setNotice((v) => !v);
    else if (id === "statement") setReady((v) => !v);
    else setFormat(id);
  }, []);

  useEffect(() => {
    if (!stage.current) return;
    const v = new CursorView(stage.current);
    v.onPress = ({ el }) => act(el?.dataset.target);
    view.current = v;
    (window as unknown as { lab: unknown }).lab = v; // TEMP
    const resize = () => v.resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      v.destroy();
      view.current = null;
    };
  }, [act]);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    v.tuning = tuning;
    v.wavePainter = tuning.clickEffect === "rings" ? drawClickRings : undefined;
    v.timeScale = slow ? 0.2 : 1;
    v.showPath = path;
  }, [tuning, slow, path]);

  // автопрогон: нажал — короткая пауза — следующая цель
  useEffect(() => {
    const v = view.current;
    const root = stage.current;
    if (!touring || !v || !root) return;
    let i = 0;
    let timer = 0;
    const next = () => {
      const el = root.querySelector<HTMLElement>(`[data-target="${TOUR[i++ % TOUR.length]}"]`);
      if (el) v.go({ el, say: el.dataset.say });
    };
    v.onRest = () => {
      timer = window.setTimeout(next, 650 / v.timeScale);
    };
    next();
    return () => {
      clearTimeout(timer);
      v.onRest = () => {};
    };
  }, [touring]);

  /** Нажали на сцену: к элементу или в пустое место — отправляем курсор туда */
  const send = (e: PointerEvent<HTMLDivElement>) => {
    const root = stage.current;
    if (!root || !view.current) return;
    setTouring(false);
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-target]");
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
    const box = root.getBoundingClientRect();
    const target: CursorTarget = el ? { el } : { point: { x: (e.clientX - box.left) / rem, y: (e.clientY - box.top) / rem } };
    view.current.go({ ...target, say: words.trim() || el?.dataset.say });
  };

  const copy = () => {
    void navigator.clipboard.writeText(JSON.stringify(tuning, null, 2)).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <main className={s.lab}>
      <div className={s.stage} ref={stage} onPointerDown={send}>
        <nav className={s.tabs}>
          {TABS.map((name, i) => (
            <span key={name} data-target={`tab-${i}`} data-on={tab === i || undefined}>
              {name}
            </span>
          ))}
        </nav>
        <span className={s.bell} data-target="bell" aria-label="Уведомления">
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M12 3a6 6 0 0 0-6 6v4.2L4.3 16.4a.6.6 0 0 0 .5.9h14.4a.6.6 0 0 0 .5-.9L18 13.2V9a6 6 0 0 0-6-6zM9.8 19a2.3 2.3 0 0 0 4.4 0z" />
          </svg>
          {unread && <i />}
        </span>

        <section className={s.toggleCard}>
          <div>
            <h2>Автопродление депозита</h2>
            <p>{auto ? "Включено до 27 декабря" : "Выключено"}</p>
          </div>
          <span className={s.toggle} data-target="toggle" data-on={auto || undefined} />
        </section>

        <section className={s.swapCard}>
          <p>Баллы</p>
          <strong>{points.toLocaleString("ru-RU")}</strong>
          <span className={s.primary} data-target="swap" data-say="Меняем баллы!">
            Обменять на рубли
          </span>
        </section>

        <section className={s.notice} data-closed={!notice || undefined}>
          <h2>{notice ? "Завтра зарплата" : "Уведомление закрыто"}</h2>
          <p>{notice ? "На счёте не хватает 380 000 ₽" : "Нажмите ещё раз, чтобы вернуть"}</p>
          <span className={s.close} data-target="close" aria-label="Закрыть">
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </span>
        </section>

        <section className={s.formats}>
          <h2>Формат выписки</h2>
          <div>
            {FORMATS.map(({ id, name }) => (
              <span key={id} data-target={id} data-on={format === id || undefined}>
                {name}
              </span>
            ))}
          </div>
        </section>

        <div className={s.pager}>
          <span>{page} из 5</span>
          <span className={s.next} data-target="next" aria-label="Дальше">
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
        </div>

        <section className={s.stars}>
          <h2>Ваше мнение</h2>
          <div>
            {[1, 2, 3, 4, 5].map((n) => (
              <span key={n} data-target={`star-${n}`} data-on={n <= stars || undefined} aria-label={`Оценка ${n}`}>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d={STAR} />
                </svg>
              </span>
            ))}
          </div>
        </section>

        <span className={s.statement} data-target="statement" data-say="Сейчас соберу" data-on={ready || undefined}>
          {ready ? "Выписка готова" : "Сформировать выписку"}
        </span>
      </div>

      <aside className={s.panel} data-open={open || undefined}>
        <button type="button" className={s.fold} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Скрыть настройки" : "Настройки курсора"}
        </button>
        {open && (
          <>
            <button type="button" className={s.tour} data-on={touring || undefined} onClick={() => setTouring(!touring)}>
              {touring ? "Остановить прогон" : "Прогнать по элементам"}
            </button>
            <div className={s.presets}>
              {PRESETS.map((p) => {
                const full = { ...DEFAULT_TUNING, ...p.tuning };
                const same = (Object.keys(full) as (keyof CursorTuning)[]).every((k) => full[k] === tuning[k]);
                return (
                  <button
                    type="button"
                    key={p.name}
                    data-on={same || undefined}
                    onClick={() => saveTuning({ ...full, clickEffect: tuning.clickEffect })}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
            <fieldset className={s.effect}>
              <legend>Эффект клика</legend>
              <div className={s.effectSwitch}>
                {(["dots", "rings"] as const).map((value) => (
                  <label key={value}>
                    <input
                      type="radio"
                      name="clickEffect"
                      value={value}
                      checked={tuning.clickEffect === value}
                      onChange={() => saveTuning({ ...tuning, clickEffect: value })}
                    />
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" aria-hidden="true">
                      <g strokeWidth={value === "dots" ? 2 : 1.5} strokeLinecap="round" strokeDasharray={value === "dots" ? "0 25" : undefined}>
                        <circle cx="10" cy="10" r="8" pathLength="400" />
                        <circle cx="10" cy="10" r="4" pathLength="200" />
                      </g>
                    </svg>
                    {value === "dots" ? "Точки" : "Круги"}
                  </label>
                ))}
              </div>
            </fieldset>
            {SLIDERS.map(({ key, label, min, max, step, unit = "" }) => (
              <label key={key} className={s.slider}>
                <span>{label}</span>
                <output>
                  {tuning[key].toLocaleString("ru-RU")}
                  {unit}
                </output>
                <input
                  type="range"
                  aria-label={label}
                  min={min}
                  max={max}
                  step={step}
                  value={tuning[key]}
                  onChange={(e) => saveTuning({ ...tuning, [key]: Number(e.target.value) })}
                />
              </label>
            ))}
            <label className={s.words}>
              <span>Реплика у курсора</span>
              <input
                type="text"
                value={words}
                maxLength={40}
                placeholder="Пусто — только стрелка"
                onChange={(e) => setWords(e.target.value)}
              />
            </label>
            <label className={s.check}>
              <input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} />
              Замедлить в 5 раз
            </label>
            <label className={s.check}>
              <input type="checkbox" checked={path} onChange={(e) => setPath(e.target.checked)} />
              Показать траекторию
            </label>
            <button type="button" className={s.copy} onClick={copy}>
              {copied ? "Скопировано" : "Скопировать настройки"}
            </button>
          </>
        )}
      </aside>
    </main>
  );
}
