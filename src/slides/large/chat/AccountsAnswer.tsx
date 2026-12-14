import { DEPOSIT } from "../expert/scenarioData";
import styles from "./AccountsAnswer.module.css";

export const KSB_ACCOUNTS_QUESTION = "Как подготовиться к платежу по кредиту с учётом автопродления депозита?";

export function AccountsAnswer() {
  return (
    <div className={styles.answer} data-node-id="7163:139213">
      <h2>Сверил депозит с графиком платежей</h2>
      <p>Если ничего не менять, {DEPOSIT.renewal} снова разместятся все {DEPOSIT.principal}, а {DEPOSIT.due} на погашение кредита нужны {DEPOSIT.payment}.</p>
      <p>Я уже подготовил уведомление об отключении автопродления. Останется подписать его не позднее<br />{DEPOSIT.cancelBy}.</p>
      <p>Когда деньги вернутся, оставьте на счёте {DEPOSIT.payment} на кредит. Остальные {DEPOSIT.remainder} можно снова разместить, если они не нужны на другие платежи.</p>
    </div>
  );
}
