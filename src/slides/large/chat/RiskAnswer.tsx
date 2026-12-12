import styles from "./RiskAnswer.module.css";

const payments = [
  ["Остаток на счёте ••1376", "1 775 000,00 ₽"],
  ["Ведомость на 23 декабря", "4 575 000,00 ₽"],
  ["Выплата маркетплейса, 24 декабря", "4 200 000,00 ₽"],
] as const;

const balances = [
  { day: "ср", value: 1.8, belowPayroll: true },
  { day: "чт", value: 6 },
  { day: "пт", value: 6 },
  { day: "сб", value: 6 },
  { day: "вс", value: 6 },
  { day: "пн", value: 6 },
  { day: "вт", value: 6 },
];

const chartMax = 6.5;
const payroll = 4.575;

function BalanceChart() {
  return (
    <figure className={styles.chart} data-node-id="6895:113014">
      <figcaption>Остаток на зарплатном счёте без перевода, млн ₽</figcaption>
      <div className={styles.plot}>
        <div className={styles.bars}>
          {balances.map(({ day, value, belowPayroll }) => (
            <div className={styles.column} key={day}>
              <div
                className={belowPayroll ? `${styles.bar} ${styles.shortfall}` : styles.bar}
                style={{ height: `${(value / chartMax) * 100}%` }}
              >
                <span className={styles.value}>{value.toFixed(1).replace(".", ",")}</span>
              </div>
              <span className={styles.day}>{day}</span>
            </div>
          ))}
          <div className={styles.threshold} style={{ bottom: `${(payroll / chartMax) * 100}%` }}>
            <span>Ведомость 4,6 млн ₽</span>
          </div>
        </div>
      </div>
    </figure>
  );
}

export function RiskAnswer() {
  return (
    <div className={styles.answer}>
      <p className={styles.summary}>На зарплату 23 декабря не хватает 2,8 млн ₽</p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Показатель</th>
            <th scope="col" className={styles.balance}>Сумма</th>
          </tr>
        </thead>
        <tbody>
          {payments.map(([label, amount]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td className={styles.balance}>{amount}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Не хватает</th>
            <td className={styles.balance}>2 800 000,00 ₽</td>
          </tr>
        </tfoot>
      </table>
      <BalanceChart />
      <p className={styles.advice}>Переведите сегодня 2,8 млн ₽ со счёта ••5250 на зарплатный счёт ••1376: маркетплейс перечислит деньги на день позже выплаты.</p>
      <div className={styles.actions}>
        <button type="button" className={styles.transfer}>Подготовить перевод</button>
        <button type="button">Открыть ведомость</button>
      </div>
    </div>
  );
}
