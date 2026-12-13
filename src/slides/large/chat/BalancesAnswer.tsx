import { available, bankGroups } from "../expert/expertAccounts";
import styles from "./BalancesAnswer.module.css";

/** Ответ «Сколько денег на всех счетах?» (Figma 7293:157331, Bubble :: Incoming → Table :: Payments) */
export const KSB_BALANCES_QUESTION = "Сколько денег на всех счетах?";
export const KSB_STATEMENT_SUGGESTION = "Скачать выписку за месяц по всем счетам";

// «Доступно» по всем рублёвым счетам вкладки «По банкам».
const accounts = bankGroups.flatMap(({ accounts }) => accounts
  .filter(({ yuan }) => !yuan)
  .map((account) => ({ ending: account.id.slice(-4), balance: available(account) })));

const format = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB" });
const total = format.format(accounts.reduce((sum, account) => sum + account.balance, 0));

/** Во время смены слайда предыдущая копия чата ещё видна под новой. */
function restoreScroll(list: HTMLTableSectionElement | null) {
  if (!list) return;
  const previous = list.closest('[aria-roledescription="слайд"]')?.previousElementSibling;
  const accounts = previous?.getElementsByClassName(styles.accounts)[0];
  if (accounts) list.scrollTop = accounts.scrollTop;
}

export function BalancesAnswer() {
  return (
    <div className={styles.answer} data-node-id="7293:157331">
      <p className={styles.summary}>На&nbsp;{accounts.length} рублёвых счетах во всех банках — {total}</p>
      <table className={styles.table} aria-label="Остатки на рублёвых счетах">
        <thead>
          <tr>
            <th scope="col">Счёт</th>
            <th scope="col" className={styles.balance}>Остаток</th>
          </tr>
        </thead>
        <tbody ref={restoreScroll} className={styles.accounts} aria-label="Рублёвые счета" tabIndex={0} data-slide-action="">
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
