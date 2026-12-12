import styles from "./TariffsWidgets.module.css";

const conditions = [
  { title: "Переводы юрлицам и ИП в другие банки", remaining: "28 999,99", fee: "0", icon: "company" },
  { title: "Переводы физлицам в другие банки", remaining: "300 000", fee: "2,5% + 149", icon: "personal" },
  { title: "Снятие наличных", remaining: "300 000", fee: "0", icon: "cash" },
];

const limits = [
  { title: "Переводы юрлицам", remaining: "150 000,11", partial: true },
  { title: "Переводы физлицам", remaining: "300 000" },
  { title: "Оплата картой", remaining: "300 000" },
];

export function TariffsWidgets() {
  return (
    <div className={styles.row} data-node-id="7145:221129">
      <article className={styles.card} data-node-id="7145:221134">
        <h2 className={styles.heading}>Условия</h2>
        <div className={styles.plan}>
          <div>
            <p>Тариф Простой</p>
            <p className={styles.planPrice}><strong className={styles.amount}>0 ₽</strong> в месяц</p>
          </div>
          <div className={styles.subscriptions}>
            <p>Подписки не подключены</p>
            <span className={styles.subscriptionIcon} aria-hidden="true" />
          </div>
        </div>
        <ul className={styles.conditions}>
          {conditions.map(({ title, remaining, fee, icon }) => (
            <li className={styles.condition} key={title}>
              <span className={styles.conditionIcon} data-icon={icon} aria-hidden="true" />
              <div className={styles.conditionCopy}>
                <p>{title}</p>
                <p className={styles.muted}>Осталось {remaining} ₽</p>
              </div>
              <strong className={styles.fee}>{fee} ₽</strong>
            </li>
          ))}
        </ul>
      </article>
      <article className={styles.card} data-node-id="7145:221135">
        <h2 className={styles.heading}>Комиссии</h2>
        <div className={styles.commissions}>
          <p className={styles.muted}>Списано за декабрь</p>
          <p className={styles.amount}>3 148,99 ₽</p>
          <div className={styles.chart} aria-hidden="true" />
          <dl className={styles.legend}>
            <div><dt>Переводы</dt><dd>2 999,99 ₽</dd></div>
            <div><dt>Другие услуги</dt><dd>149,00 ₽</dd></div>
          </dl>
        </div>
      </article>
      <article className={styles.card} data-node-id="7145:221142">
        <h2 className={styles.heading}>Лимиты компании</h2>
        <div className={styles.limits}>
          <ul className={styles.limitList}>
            {limits.map(({ title, remaining, partial }) => (
              <li key={title}>
                <p className={styles.muted}>{title}</p>
                <p className={styles.limitAmount}>Осталось {remaining} ₽</p>
                <div className={styles.limitBar} data-partial={partial} aria-hidden="true" />
              </li>
            ))}
          </ul>
          <p className={styles.muted}>Посмотреть всё</p>
        </div>
      </article>
    </div>
  );
}
