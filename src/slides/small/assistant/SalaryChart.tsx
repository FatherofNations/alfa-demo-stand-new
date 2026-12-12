/* eslint-disable @next/next/no-img-element -- локальные SVG */
import { asset } from "@/lib/basePath";
import s from "./SalaryChart.module.css";

/** График выручки в чате о зарплате (Figma 6953:182094): 5 серых столбиков и зелёный — 29 декабря */
const BARS = [
  { date: "24 дек", label: "105к", h: 129 },
  { date: "25 дек", label: "112к", h: 137.6 },
  { date: "26 дек", label: "120к", h: 147.43 },
  { date: "27 дек", label: "128к", h: 157.26 },
  { date: "28 дек", label: "136к", h: 167.09 },
  { date: "29 дек", label: "140к", h: 172 },
];

export function SalaryChart() {
  return (
    <div className={s.wrap} data-msg="chart">
      <div className={s.card}>
        {BARS.map((b, i) => {
          const last = i === BARS.length - 1;
          return (
            <div key={b.date} className={s.col} data-last={last || undefined} style={{ "--i": i } as React.CSSProperties}>
              <div className={s.area}>
                <i className={s.grid} />
                <i className={s.base} />
                <div className={s.bar} style={{ height: `${b.h}rem` }}>
                  {last ? <span className={s.green} /> : <img src={asset(`/svg/salary/bar-${i}.svg`)} alt="" draggable={false} />}
                </div>
                <span className={s.value} style={{ bottom: `${b.h + 4}rem` }}>
                  {b.label}
                </span>
              </div>
              <span className={s.month}>{b.date}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
