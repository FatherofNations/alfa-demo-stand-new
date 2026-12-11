/* eslint-disable @next/next/no-img-element -- локальные SVG */
import { asset } from "@/lib/basePath";
import s from "./ForecastChart.module.css";

const DAYS = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"];

/**
 * «Прогноз остатка» в чате о зарплате (Figma 7320:154779, 502×254): факт — сплошная линия до вторника,
 * прогноз — пунктир; во вторник остаток уходит ниже нуля (красная точка и подсветка дня).
 */
export function ForecastChart() {
  return (
    <div className={s.chart} data-msg="chart">
      <p className={s.title}>Прогноз остатка</p>
      <p className={s.period}>23–29 ноября</p>
      <div className={s.plot}>
        <i className={s.negative} />
        <img className={s.zero} src={asset("/svg/salary/forecast-zero.svg")} alt="" draggable={false} />
        <span className={s.zeroLabel}>0 ₽</span>
        <img className={s.forecast} src={asset("/svg/salary/forecast-forecast.svg")} alt="" draggable={false} />
        <img className={s.actual} src={asset("/svg/salary/forecast-actual.svg")} alt="" draggable={false} />
        <i className={s.point} />
      </div>
      <div className={s.days}>
        {DAYS.map((day) => (
          <span key={day} data-low={day === "вт" || undefined}>
            {day}
          </span>
        ))}
      </div>
      <div className={s.footer}>
        <span>Вторник, после зарплаты</span>
        <b>−380 000 ₽</b>
      </div>
    </div>
  );
}
