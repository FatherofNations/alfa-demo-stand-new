import { bankGroups } from "../expert/expertAccounts";
import styles from "./BalancesAnswer.module.css";

/** Ответ «Сколько денег на всех счетах?» (Figma 7293:157218, Bubble :: Incoming → Table :: Payments) */
export const KSB_BALANCES_QUESTION = "Сколько денег на всех счетах?";
export const KSB_STATEMENT_SUGGESTION = "Скачать выписку за месяц по всем счетам";

// «Доступно» по всем рублёвым счетам вкладки «По банкам».
const accounts = bankGroups.flatMap(({ accounts }) => accounts
  .filter(({ yuan }) => !yuan)
  .map(({ id, amounts }) => ({ ending: id.slice(-4), balance: Number(amounts[4].replaceAll(" ", "")) })));

const format = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB" });
const total = format.format(accounts.reduce((sum, account) => sum + account.balance, 0));

export function BalancesAnswer() {
  return (
    <div className={styles.answer} data-node-id="7293:157265">
      <p className={styles.summary}>На рублёвых счетах во всех банках — {total}</p>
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
              <td className={styles.balance}>{format.format(balance)}</td>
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
