import { DEPOSIT_DATES } from "../expert/scenarioData";
import styles from "./AccountsAnswer.module.css";

export const KSB_ACCOUNTS_QUESTION = "Как подготовиться к платежу по кредиту с учётом автопродления депозита?";

export function AccountsAnswer() {
  return (
    <div className={styles.answer} data-node-id="7163:139213">
      <h2>Сверил депозит с графиком платежей</h2>
      <p>Если ничего не менять, {DEPOSIT_DATES.renewal} снова разместятся все 23 млн ₽, а 30 декабря на погашение кредита нужны 4,5 млн ₽.</p>
      <p>Я уже подготовил уведомление об отключении автопродления. Останется подписать его не позднее<br />{DEPOSIT_DATES.cancelBy}.</p>
      <p>Когда деньги вернутся, оставьте на счёте 4,5 млн ₽ на кредит. Остальные 18,5 млн ₽ можно снова разместить, если они не нужны на другие платежи.</p>
    </div>
  );
}
