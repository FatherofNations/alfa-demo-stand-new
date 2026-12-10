import { demoUser } from "@/lib/demoUser";
import { AssistantBar } from "@/components/assistant/AssistantBar";
import { Fragment } from "react";
import { Picture } from "@/components/Picture/Picture";
import { asset } from "@/lib/basePath";
import styles from "./ExpertDashboard.module.css";

const productLinks = [
  ["Все сервисы", "services"],
  ["Альфа-Выгодно", "expert-loyalty"],
];
const commonMenu = [
  ["Новый платёж", "new-payment"],
  ["Лента операций", "operations"],
];
const accountsMenu = [
  ["Импорт реестров", "import-payment"],
  ["Выписка", "statement"],
  ["Счета", "accounts"],
  ["Контрагенты", "expert-counterparties"],
];
const startMenu = [
  ...commonMenu,
  ["Платежи в работе", "payments-in-progress"],
  ...accountsMenu,
  ["Справки", "expert-certificates"],
  ["Счета на оплату", "expert-invoice"],
  ["Карты", "expert-cards"],
];
const salaryMenu = [
  ...commonMenu,
  ...accountsMenu,
  ["Единый остаток", "expert-balance"],
  ["ВЭД", "expert-foreign-trade"],
  ["Расширенное БСК", "expert-bsc"],
  ["Расчёты за ЖКУ", "expert-utility"],
];
const actions = [
  ["Пополнить счёт", "expert-top-up"],
  ["Скачать выписку", "download-statement"],
  ["Создать платёж", "create-payment"],
  ["Импорт платежей", "import-payment"],
  ["Выставить счёт", "expert-issue-invoice"],
];
const balances = [
  {
    title: "Единый остаток",
    subtitle: "в 3 компаниях",
    start: "10,5",
    salary: "300",
    note: "пул активен",
    barClass: styles.poolProgress,
  },
  {
    title: "Расширенное БСК",
    subtitle: "4 контракта",
    start: "18,2",
    salary: "78,2",
    note: "проведённые платежи",
    barClass: styles.contractProgress,
  },
];
const tabs = ["Счета", "Заявки", "Операции", "Кредиты"];
const groups = ["По компаниям", "По банкам", "По валютам"];
const columns = ["Название", "Входящий", "Поступления", "Списания", "Исходящий", "Доступно"];

type Account = { id: string; bank: string; yuan?: boolean; amounts: string[] };

/** Компании филиала и их счета: «Доступно» по счетам складывается в сумму компании */
const companies: { name: string; logo: string; total: string; accounts: Account[] }[] = [
  {
    name: "ООО «Ванкор-Н»",
    logo: "expert-company",
    total: "67 390 000,00 ₽  ·  4 330 000,00 ¥",
    accounts: [
      { id: "0025250", bank: "alfa", amounts: ["57 320 000", "40 460 000", "48 530 000", "49 250 000", "49 250 000"] },
      { id: "0037184", bank: "vtb", amounts: ["12 840 500", "8 315 200", "6 490 700", "14 665 000", "14 665 000"] },
      { id: "0048902", bank: "teal-bank", amounts: ["3 205 000", "1 480 000", "2 735 000", "1 950 000", "1 700 000"] },
      { id: "0051376", bank: "alfa", amounts: ["890 000", "2 145 000", "1 260 000", "1 775 000", "1 775 000"] },
      { id: "0063815", bank: "alfa", yuan: true, amounts: ["4 120 000", "2 860 000", "3 540 000", "3 440 000", "3 440 000"] },
    ],
  },
  {
    name: "ООО «Ванкор-Сервис»",
    logo: "expert-company-service",
    total: "27 920 000,00 ₽  ·  1 500 000,00 ¥",
    accounts: [
      { id: "0072418", bank: "alfa", amounts: ["18 450 000", "9 120 000", "11 870 000", "15 700 000", "15 700 000"] },
      { id: "0079036", bank: "vtb", amounts: ["6 230 000", "3 940 000", "2 610 000", "7 560 000", "7 560 000"] },
      { id: "0081154", bank: "teal-bank", amounts: ["2 115 000", "860 000", "1 340 000", "1 635 000", "1 480 000"] },
      { id: "0082903", bank: "alfa", amounts: ["2 940 000", "1 715 000", "1 475 000", "3 180 000", "3 180 000"] },
      { id: "0084627", bank: "alfa", yuan: true, amounts: ["1 260 000", "940 000", "700 000", "1 500 000", "1 500 000"] },
    ],
  },
  {
    name: "ООО «Северный терминал»",
    logo: "expert-company-terminal",
    total: "14 645 000,00 ₽",
    accounts: [
      { id: "0090315", bank: "alfa", amounts: ["9 870 000", "4 650 000", "5 320 000", "9 200 000", "9 200 000"] },
      { id: "0093742", bank: "vtb", amounts: ["3 410 000", "1 275 000", "1 985 000", "2 700 000", "2 700 000"] },
      { id: "0096208", bank: "alfa", amounts: ["540 000", "1 380 000", "815 000", "1 105 000", "1 105 000"] },
      { id: "0098571", bank: "teal-bank", amounts: ["1 820 000", "590 000", "640 000", "1 770 000", "1 640 000"] },
    ],
  },
];

function Icon({
  name,
  size = 20,
  className,
  folder = "ksb",
}: {
  name: string;
  size?: 12 | 16 | 18 | 20 | 24 | 28 | 32;
  className?: string;
  folder?: "ksb" | "dashboard" | "assistant";
}) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`${styles.icon} ${className ?? ""}`} src={asset(`/svg/${folder}/${name}.svg`)} alt="" width={size} height={size} draggable={false} />;
}

function Topbar() {
  return (
    <header className={styles.topbar} data-part="topbar">
      <div className={styles.brand} data-flip="brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/svg/ksb/logo.svg")} alt="Альфа-Бизнес" width={248} height={64} draggable={false} />
      </div>
      <div className={styles.headerControls}>
        <div className={styles.notifications}>
          {["mail", "bell"].map((name) => <span className={styles.headerIcon} key={name}><Icon name={name} /></span>)}
        </div>
        <span className={styles.headerDivider} />
        <div className={styles.company}>
          <div className={styles.companyMarks}><Picture name="ksb-expert/company-marks" className={styles.marksImage} /></div>
          <div>
            Филиалы северо-запад
            <div className={styles.companyPerson}>{demoUser.surnameWithInitials}</div>
          </div>
        </div>
        <span className={styles.headerDivider} />
        <span className={styles.expert}>
          <Picture name="ksb-expert/expert-avatar" className={styles.avatar} alt={demoUser.firstName} />
          Финансовый эксперт
        </span>
        <span className={styles.headerDivider} />
        <span className={styles.headerIcon}><Icon name="exit" /></span>
      </div>
    </header>
  );
}

function MenuItems({ items, muted = false }: { items: string[][]; muted?: boolean }) {
  return items.map(([label, icon]) => (
    <div key={label} className={styles.menuItem}>
      <span className={styles.menuIcon}>
        <Icon name={icon} className={muted && !icon.startsWith("expert-") ? styles.mutedMenuIcon : undefined} />
      </span>
      {label}
    </div>
  ));
}

function Sidebar({ salary }: { salary: boolean }) {
  return (
    <aside className={styles.sidebar} data-part="sidebar">
      <MenuItems items={productLinks} />
      <div className={styles.menuDivider} />
      <MenuItems items={salary ? salaryMenu : startMenu} muted />
      <div className={styles.menuDivider} />
      <div className={styles.menuItem}>
        <span className={`${styles.menuIcon} ${styles.procurement}`}><Icon folder="dashboard" name="procurement" /></span>
        Госзакупки
      </div>
      {salary && (
        <div className={`${styles.menuItem} ${styles.menuSettings}`}>
          <span className={styles.menuIcon}><Icon name="settings" /></span>
          Настроить меню
        </div>
      )}
    </aside>
  );
}

function Widgets({ variant }: { variant: "start" | "salary" }) {
  const salary = variant === "salary";
  return (
    <div className={styles.widgets}>
      <article className={`${styles.widget} ${styles.summary}`} data-summary="">
        <div className={styles.summaryLabel}>Сводка от ИИ</div>
        <Icon name="assistant" size={32} className={styles.summaryIcon} />
        <h2>{salary ? "Завтра зарплата" : "Остаток на сегодня"}</h2>
        {salary ? (
          <p>На зарплатном счёте<br />не хватает 2,8 млн ₽. Выплата маркетплейса ожидается позже</p>
        ) : (
          <p>
            У «Ванкор-Н» 67,39 млн ₽.<br />
            Сегодня 3 платежа на 5,4 млн ₽.<br />
            После них — 61,99 млн ₽.
          </p>
        )}
      </article>
      <article className={styles.widget}>
        <h2>Дела в работе</h2>
        <div className={styles.workList}>
          {["Оплатить", "Подписать", "Отправить"].map((label, index) => (
            <div className={styles.workItem} key={label}>
              {label}
              <span className={index === 0 ? styles.redCount : styles.count}>{index === 0 ? 3 : 1}</span>
            </div>
          ))}
          <p>Ещё 12 документов</p>
        </div>
      </article>
      {balances.map((balance) => (
        <article className={styles.widget} key={balance.title}>
          <h2>{balance.title}</h2>
          <p className={styles.widgetSubtitle}>{balance.subtitle}</p>
          <Icon name="chevron-right" className={styles.widgetChevron} />
          <div className={styles.balance}>
            <strong>{balance[variant]} млн ₽</strong>
            <p>{balance.note}</p>
            <div className={`${styles.progress} ${balance.barClass}`} aria-hidden="true"><span /><span /></div>
          </div>
        </article>
      ))}
      <article className={`${styles.widget} ${styles.payroll}`}>
        <Picture name="ksb-expert/salary-art" className={styles.payrollArt} />
        <h2>Зарплатный проект</h2>
        <p className={styles.widgetSubtitle}>
          Новые условия<br />{salary ? <>для вашего<br />бизнеса</> : "онлайн-инкассации"}
        </p>
        <span className={styles.timer}><Icon name="expert-lightning" size={16} />23 ч 59 м</span>
      </article>
      <article className={styles.widget}>
        <h2>Задания</h2>
        <p className={styles.widgetSubtitle}>4 из 8 выполнено</p>
        <Icon name="chevron-right" className={styles.widgetChevron} />
        <div className={styles.tasks}>
          <p>Защитите бизнес<br />от блокировок</p>
          <p>Изучить условия<br />тарифа</p>
        </div>
      </article>
    </div>
  );
}

function Accounts({ salary }: { salary: boolean }) {
  return (
    <>
      <div className={styles.tabs}>
        <div className={styles.tabLabels}>
          {tabs.map((tab, index) => (
            <span className={index === 0 ? styles.currentTab : undefined} key={tab}>
              {tab}{index === 1 && <span className={styles.redCount}>3</span>}
            </span>
          ))}
          <Icon name="plus" className={styles.lightIcon} />
        </div>
        <Icon name="settings" className={styles.darkIcon} />
      </div>
      <section className={styles.accounts} aria-label="Счета">
        <div className={styles.tableTools}>
          <div className={styles.groups}>
            {groups.map((group, index) => <span className={index === 0 ? styles.currentGroup : undefined} key={group}>{group}</span>)}
            <Icon name="plus" className={styles.lightIcon} />
          </div>
          <div className={styles.displayMode}><span>Данные</span><span>Анализ</span></div>
          <div className={styles.tableActions}>
            <Icon name="eye" />
            <Icon name="expand" size={16} className={styles.darkIcon} />
            <span className={styles.tableDivider} />
            <div className={styles.tablePills}>
              <span>Скачать <Icon name="chevron-down" size={16} className={styles.darkIcon} /></span>
              <span><Icon name="expert-spark" size={12} className={salary ? undefined : styles.blueSpark} />{salary ? "ИИ-сводка" : "АИ сводка"}</span>
            </div>
          </div>
        </div>
        <table className={styles.table}>
          <thead>
            <tr>
              <th aria-label="Номер" />
              {columns.map((column) => (
                <th scope="col" key={column}><span>{column}<Icon name="chevron-down" size={16} className={styles.sortIcon} /></span></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {companies.map((company) => (
              <Fragment key={company.name}>
                <tr className={styles.companyRow}>
                  <td><Icon name="chevron-down" size={12} className={styles.darkIcon} /></td>
                  <th scope="rowgroup" colSpan={6}>
                    <span><Icon name={company.logo} size={24} />{company.name}  ·  {company.total}</span>
                  </th>
                </tr>
                {company.accounts.map(({ id, bank, yuan, amounts }, index) => (
                  <tr className={styles.accountRow} key={id}>
                    <td>{index + 1}</td>
                    <th scope="row">
                      <span><Icon name={`expert-${bank}`} size={16} />{yuan ? "Юаневый" : "Рублёвый"} счёт · {id}</span>
                    </th>
                    {amounts.map((amount, column) => <td key={column}>{amount},00 {yuan ? "¥" : "₽"}</td>)}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

export function ExpertDashboard({
  className,
  variant = "start",
}: {
  className?: string;
  variant?: "start" | "salary";
}) {
  const salary = variant === "salary";

  return (
    <div className={`${styles.page} ${salary ? styles.salary : styles.start} ${className ?? ""}`}>
      <div className={styles.frame}>
        <Topbar />
        <Sidebar salary={salary} />
        <main className={styles.content} data-part="content">
          <div className={styles.actions}>
            {actions.map(([label, icon]) => <span key={label}><Icon name={icon} size={18} />{label}</span>)}
            <span className={styles.more}>Ещё</span>
          </div>
          <Widgets variant={variant} />
          <Accounts salary={salary} />
        </main>
      </div>
      <AssistantBar attach={!salary} />
    </div>
  );
}
