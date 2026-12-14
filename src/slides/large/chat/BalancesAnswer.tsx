import { asset } from "@/lib/basePath";
import { AccountLogo } from "../expert/AccountLogo";
import { afterMultibank, balancePreviewSize, balanceRows, formatAccountCount, formatBalance } from "../expert/expertAccounts";
import styles from "./BalancesAnswer.module.css";

/** Ответ «Сколько денег на всех счетах?» (Figma 7293:157331, Bubble :: Incoming → Table :: Payments) */
export const KSB_BALANCES_QUESTION = "Сколько денег на всех счетах?";
export const KSB_STATEMENT_SUGGESTION = "Скачать выписку за месяц по всем счетам";

const visibleRows = balanceRows.slice(0, balancePreviewSize);
const hiddenCount = balanceRows.length - visibleRows.length;

export function BalancesAnswer() {
  return (
    <div className={styles.answer} data-node-id="7293:157331">
      <p className={styles.summary}>
        <span>Всего на {balanceRows.length} рублёвых счетах</span>
        <span className={styles.balance}>{afterMultibank.total}</span>
      </p>
      <table className={styles.table} aria-label="Остатки на рублёвых счетах">
        <thead>
          <tr>
            <th scope="col">Счёт</th>
            <th scope="col" className={styles.balance}>Остаток</th>
          </tr>
        </thead>
        <tbody aria-label="Рублёвые счета">
          {visibleRows.map(({ id, bank, logo, balance }) => (
            <tr key={id}>
              <th scope="row">
                <AccountLogo name={logo} size={20} alt={bank} />
                Рублёвый счёт ••{id.slice(-4)}
              </th>
              <td className={styles.balance}>{formatBalance(balance)}</td>
            </tr>
          ))}
        </tbody>
        {hiddenCount > 0 && (
          <tfoot>
            <tr>
              <td colSpan={2}>
                <span className={styles.more}>
                  Ещё {formatAccountCount(hiddenCount)}
                  {/* eslint-disable-next-line @next/next/no-img-element -- локальная иконка чата */}
                  <img src={asset("/svg/assistant/chevron-down.svg")} alt="" width={20} height={20} />
                </span>
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
