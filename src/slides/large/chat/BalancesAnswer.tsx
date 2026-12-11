import styles from "./BalancesAnswer.module.css";

/** Ответ «Сколько денег на всех счетах?» (Figma 7293:157218, Bubble :: Incoming → Table :: Payments) */
export const KSB_BALANCES_QUESTION = "Сколько денег на всех счетах?";
export const KSB_STATEMENT_SUGGESTION = "Скачать выписку за месяц по всем счетам";

const accounts = [
  { ending: "6550", balance: "12 400 000,00 ₽" },
  { ending: "6553", balance: "7 150 000,00 ₽" },
  { ending: "6322", balance: "3 800 000,00 ₽" },
  { ending: "4884", balance: "1 299 922,00 ₽" },
];

const total = "24 649 922,00 ₽";

export function BalancesAnswer() {
  return (
    <div className={styles.answer} data-node-id="7293:157265">
      <p className={styles.summary}>На четырёх рублёвых счетах компании — {total}</p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Счёт</th>
            <th scope="col" className={styles.balance}>Остаток</th>
          </tr>
        </thead>
        <tbody>
          {accounts.map(({ ending, balance }) => (
            <tr key={ending}>
              <th scope="row">Рублёвый счёт ••{ending}</th>
              <td className={styles.balance}>{balance}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Итого</th>
            <td className={styles.balance}>{total}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
