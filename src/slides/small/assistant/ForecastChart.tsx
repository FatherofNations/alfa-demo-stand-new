import { demoCalendar } from "@/lib/demoCalendar";
import s from "./ForecastChart.module.css";

const DAYS = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"];
const payday = demoCalendar.paydayIndex;
const x = (day: number) => 9 + day * 79;
const low = x(payday);

/** Прогноз без пополнения. Минимум приходится на зарплату, восстановление — на следующий день. */
export function ForecastChart() {
  return (
    <div className={s.chart} data-msg="chart">
      <p className={s.title}>Прогноз остатка</p>
      <p className={s.period}>{demoCalendar.week}</p>
      <svg className={s.plot} viewBox="0 0 502 126" role="img"
        aria-label={`${demoCalendar.payday} остаток уйдёт в минус. ${demoCalendar.marketplace} поступит выплата от маркетплейса.`}>
        <rect x={low - 33} y="94" width="66" height="30" fill="#e04538" fillOpacity=".08" />
        <path d="M0 94H502" stroke="#cfd1d8" strokeWidth="1.5" strokeDasharray="4 5" strokeLinecap="round" />
        <g fill="none" strokeWidth="3.5" strokeLinejoin="round">
          <path d={`M9 14 L${x(1)} 17 L${x(payday - 1)} 14 L${low} 114`} stroke="#6c5df6" />
          <path d={`M${low} 114 L${x(payday + 1)} 30 L501 20`} stroke="#aba4ff" strokeDasharray="9 5" />
        </g>
        <circle cx={low} cy="114" r="7.5" stroke="white" strokeWidth="3" fill="#ec2d20" />
      </svg>
      <div className={s.days}>
        {DAYS.map((day, i) => (
          <span key={day} data-low={i === payday || undefined}>{day}</span>
        ))}
      </div>
    </div>
  );
}
