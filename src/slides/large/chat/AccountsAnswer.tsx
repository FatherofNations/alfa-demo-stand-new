import styles from "./AccountsAnswer.module.css";

export const KSB_ACCOUNTS_QUESTION = "Сколько денег на всех счетах?";
export const KSB_ACCOUNTS_SUGGESTION = "Скачать выписку за месяц по всем счетам";

const accounts = [
  { ending: "6550", balance: "12 400 000,00 ₽" },
  { ending: "6553", balance: "7 150 000,00 ₽" },
  { ending: "6322", balance: "3 800 000,00 ₽" },
  { ending: "4884", balance: "1 299 922,00 ₽" },
];

const totalBalance = "24 649 922,00 ₽";

export function AccountsAnswer() {
  return (
    <div className={styles.answer}>
      <p className={styles.summary}>
        На четырёх рублёвых счетах компании — {totalBalance}
      </p>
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
            <td className={styles.balance}>{totalBalance}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
