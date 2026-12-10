"use client";

import { Picture, type AssetName } from "@/components/Picture/Picture";
import styles from "./StartWidgets.module.css";

const tasks = [
  { title: "Защитить бизнес\nот блокировок", art: "accountant/start/protect", node: "7145:218500" },
  { title: "Пополнить счёт", art: "accountant/start/deposit", node: "7145:218501", fit: "deposit" },
  { title: "Изучить условия\nтарифа", art: "accountant/start/tariff", node: "7145:218502", fit: "tariff" },
  { title: "Переводить\nбез комиссии\nс подпиской", art: "accountant/start/transfer", node: "7145:218503" },
  { title: "Подключить\nналоговую копилку", art: "accountant/start/tax", node: "7145:218504" },
] as const satisfies readonly { title: string; art: AssetName; node: string; fit?: string }[];

export function StartWidgets() {
  return (
    <div className={styles.row} data-node-id="7145:218498">
      <article className={`${styles.card} ${styles.overview}`} data-node-id="7145:218499">
        <h2 className={styles.overviewTitle}>Все задания</h2>
        <div className={styles.completion}>
          <p>0/7 выполнено</p>
          <div className={styles.progress} role="progressbar" aria-label="Выполнено заданий" aria-valuenow={0} aria-valuemax={7} />
        </div>
        <div className={styles.overviewArt}>
          <Picture name="accountant/start/overview" className={styles.overviewImage} />
        </div>
      </article>
      {tasks.map((task) => (
        <article className={styles.card} key={task.node} data-node-id={task.node}>
          <h2 className={styles.taskTitle}>{task.title}</h2>
          <p className={styles.taskMeta}>
            <strong className={styles.points}>500<span className={styles.bonus} role="img" aria-label="бонусов" /></strong>
            <span>1 мин</span>
          </p>
          <div className={styles.taskArt} data-fit={"fit" in task ? task.fit : undefined}>
            <Picture name={task.art} className={styles.taskImage} />
          </div>
        </article>
      ))}
    </div>
  );
}
