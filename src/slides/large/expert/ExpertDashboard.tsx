"use client";

import { AssistantBar } from "@/components/assistant/AssistantBar";
import { BranchMarks } from "@/components/BranchMarks/BranchMarks";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Picture } from "@/components/Picture/Picture";
import { asset } from "@/lib/basePath";
import { AccountLogo } from "./AccountLogo";
import { CompanyLogo } from "@/components/CompanyLogo/CompanyLogo";
import { afterMultibank, bankGroups, beforeMultibank, companies, formatAccountCount, formatBalance, initialCompanies } from "./expertAccounts";
import { DEPOSIT, EXPERT_ACCOUNT } from "./scenarioData";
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
const menu = [
  ...commonMenu,
  ...accountsMenu,
  ["Единый остаток", "expert-balance"],
  ["ВЭД", "expert-foreign-trade"],
  ["Расширенное БСК", "expert-bsc"],
  ["Расчёты за ЖКУ", "expert-utility"],
];
const actions = [
  ["Пополнить счёт", "expert-top-up"],
  ["Скачать выписку", "download-statement"],
  ["Создать платёж", "create-payment"],
  ["Импорт платежей", "import-payment"],
  ["Выставить счёт", "expert-issue-invoice"],
];
const tabs = ["Счета", "Заявки", "Операции", "Кредиты"];
const groupLabels = { companies: "По компаниям", banks: "По банкам", currencies: "По валютам" };
export type AccountView = "preview" | "connected" | "banks" | "salary";
const columns = ["Название", "Входящий", "Поступления", "Списания", "Исходящий", "Доступно"];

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
          {["mail", "bell"].map((name) => <span className={styles.headerIcon} data-flip={name} key={name}><Icon name={name} /></span>)}
        </div>
        <span className={styles.headerDivider} data-flip="divider-company" />
        <div className={styles.company} data-flip="company">
          <div className={styles.companyMarks}><BranchMarks /></div>
          <div>
            {EXPERT_ACCOUNT.company}
            <div className={styles.companyPerson}>{EXPERT_ACCOUNT.name}</div>
          </div>
        </div>
        <span className={styles.headerDivider} data-flip="divider-role" />
        <span className={styles.expert} data-flip="role">
          <Picture name="ksb-expert/expert-avatar" className={styles.avatar} alt="" />
          {EXPERT_ACCOUNT.role}
        </span>
        <span className={styles.headerDivider} data-flip="divider-exit" />
        <span className={styles.headerIcon} data-flip="exit"><Icon name="exit" /></span>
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

function Sidebar({ settings }: { settings: boolean }) {
  return (
    <aside className={styles.sidebar} data-part="sidebar">
      <MenuItems items={productLinks} />
      <div className={styles.menuDivider} />
      <MenuItems items={menu} muted />
      <div className={styles.menuDivider} />
      <div className={styles.menuItem}>
        <span className={`${styles.menuIcon} ${styles.procurement}`}><Icon folder="dashboard" name="procurement" /></span>
        Госзакупки
      </div>
      {settings && (
        <div className={`${styles.menuItem} ${styles.menuSettings}`}>
          <span className={styles.menuIcon}><Icon name="settings" /></span>
          Настроить меню
        </div>
      )}
    </aside>
  );
}

function SummaryCard() {
  return (
    <button type="button" className={`${styles.widget} ${styles.depositSummary}`} data-summary="" data-node-id="7278:469113">
      <Icon name="assistant" size={32} />
      <strong>Депозит на {DEPOSIT.principal}<br />продлится {DEPOSIT.renewal}</strong>
      <span>Покажу, как отложить<br />{DEPOSIT.payment} на платёж<br />по кредиту</span>
    </button>
  );
}

function Widgets({ connected }: { connected: boolean }) {
  const summary = connected ? afterMultibank : beforeMultibank;
  const balances = [
    {
      title: "Единый остаток",
      subtitle: `в ${connected ? companies.length : initialCompanies.length} компаниях`,
      amount: summary.total,
      note: `${formatAccountCount(summary.accounts.length)} в рублях`,
      barClass: styles.poolProgress,
    },
    {
      title: "Расширенное БСК",
      subtitle: "4 контракта",
      amount: "78,2 млн ₽",
      note: "проведённые платежи",
      barClass: styles.contractProgress,
    },
  ];
  return (
    <div className={styles.widgets}>
      <SummaryCard />
      <article className={styles.widget}>
        <h2>Дела в работе</h2>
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
            <strong>{balance.amount}</strong>
            <p>{balance.note}</p>
            <div className={`${styles.progress} ${balance.barClass}`} aria-hidden="true"><span /><span /></div>
          </div>
        </article>
      ))}
      <article className={`${styles.widget} ${styles.payroll}`}>
        <Picture name="ksb-expert/salary-art" className={styles.payrollArt} />
        <h2>Зарплатный проект</h2>
        <p className={styles.widgetSubtitle}>
          Новые условия<br />для вашего<br />бизнеса
        </p>
        <span className={styles.timer}><Icon name="expert-lightning" size={16} />23 ч 59 м</span>
      </article>
      <article className={styles.widget}>
        <h2>Задания</h2>
        <p className={styles.widgetSubtitle}>4 из 8 выполнено</p>
        <Icon name="chevron-right" className={styles.widgetChevron} />
        <div className={styles.tasks}>
          <p>Защитите бизнес<br />от блокировок</p>
          <p>Изучить условия<br />тарифа</p>
        </div>
      </article>
    </div>
  );
}

/** Порядок фильтров таблицы везде один: мультибанк («По банкам») — всегда третий */
const GROUP_ORDER = ["companies", "currencies", "banks"] as const;
type Group = (typeof GROUP_ORDER)[number];

/**
 * Фильтры над таблицей: подложка выбранного фильтра переезжает плавно (как сегмент-контрол),
 * размеры фильтров одинаковые во всех состояниях — ничего не прыгает при подключении мультибанка
 */
function GroupTabs({ active, preview }: { active: Group; preview: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const el = root.current?.querySelector<HTMLElement>(`[data-group="${active}"]`);
    if (!el) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
    setPill({ left: el.offsetLeft / rem, width: el.offsetWidth / rem });
    // первая отрисовка — сразу на месте, переезд только при смене фильтра
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [active]);
  return (
    <div ref={root} className={styles.groups} data-ready={ready || undefined}>
      {pill && <span className={styles.groupPill} style={{ left: `${pill.left}rem`, width: `${pill.width}rem` }} aria-hidden="true" />}
      {GROUP_ORDER.map((group) => (
        <button
          type="button"
          className={active === group ? styles.currentGroup : undefined}
          aria-pressed={active === group}
          data-group={group}
          data-preview={group === "banks" && preview ? "" : undefined}
          data-bank-tab={group === "banks" ? "" : undefined}
          key={group}
        >
          {group === "banks" && (
            // рекламный фильтр до подключения (Figma 7274:457893): пунктир 5/5, без плюсика
            <span className={styles.previewFrame} aria-hidden="true">
              <svg className={styles.previewDash}>
                <rect x="0.5" y="0.5" rx="7.5" />
              </svg>
            </span>
          )}
          {group === "banks" && <Picture name="ksb-expert/bank-preview" className={styles.bankPreview} />}
          <span>{groupLabels[group]}</span>
        </button>
      ))}
    </div>
  );
}

function Accounts({ view }: { view: AccountView }) {
  const active: Group = view === "banks" ? "banks" : "companies";
  const records = active === "banks" ? bankGroups : view === "preview" ? initialCompanies : companies;
  const rowNumbers = new Map(records.flatMap(group => group.accounts).map(({ id }, i) => [id, i + 1]));
  return (
    <>
      <div className={styles.tabs}>
        <div className={styles.tabLabels}>
          {tabs.map((tab, index) => (
            <span className={index === 0 ? styles.currentTab : undefined} key={tab}>
              {tab}{index === 1 && <span className={styles.redCount}>3</span>}
            </span>
          ))}
        </div>
        <Icon name="settings" className={styles.darkIcon} />
      </div>
      <section className={styles.accounts} aria-label="Счета">
        <div className={styles.tableTools}>
          <GroupTabs active={active} preview={view === "preview"} />
          <div className={styles.displayMode}><span>Данные</span><span>Анализ</span></div>
          <div className={styles.tableActions}>
            <Icon name="eye" size={28} className={styles.eyeIcon} />
            <Icon name="expand" size={16} className={styles.darkIcon} />
            <span className={styles.tableDivider} />
            <div className={styles.tablePills}>
              <span>Скачать <Icon name="chevron-down" size={16} className={styles.darkIcon} /></span>
              <span><Icon name="expert-spark" size={12} />ИИ-сводка</span>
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
            {records.map((company) => (
              <tbody key={company.name} className={active === "banks" ? styles.bankRows : undefined}>
                <tr className={styles.companyRow}>
                  <td><Icon name="chevron-down" size={12} className={styles.darkIcon} /></td>
                  <th scope="rowgroup" colSpan={6}>
                    <span>
                      {"kind" in company ? (
                        <AccountLogo name={company.logo} size={24} />
                      ) : (
                        <CompanyLogo name={company.logo} className={styles.companyLogo} />
                      )}
                      <span className={styles.groupTitle}>{`${company.name}  ·  ${company.total}`}</span>
                    </span>
                  </th>
                </tr>
                {company.accounts.map(({ id, bank, opening, incoming, outgoing, closing, available }) => (
                  <tr className={styles.accountRow} key={id}>
                    <td>{rowNumbers.get(id)}</td>
                    <th scope="row">
                      <span>{view === "salary" && <AccountLogo name={`expert-${bank}`} size={24} />}Рублёвый счёт · {id}</span>
                    </th>
                    {[opening, incoming, outgoing, closing, available].map((amount, column) => (
                      <td key={column}>{formatBalance(amount)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
        </table>
      </section>
    </>
  );
}

export function ExpertDashboard({
  className,
  view = "preview",
  bankFocus,
  question,
  children,
}: {
  className?: string;
  view?: AccountView;
  bankFocus?: "scroll" | "settled";
  question?: string;
  children?: ReactNode;
}) {
  return (
    <div className={`${styles.page} ${className ?? ""}`} data-account-view={view} data-expert-summary="deposit">
      <div className={styles.frame} inert={!!children}>
        <Topbar />
        <Sidebar settings={view === "banks" || view === "salary"} />
        <main className={styles.content} data-part="content" data-bank-focus={bankFocus}>
          <div className={styles.contentBody}>
            <div className={styles.actions}>
              {actions.map(([label, icon]) => <span key={label}><Icon name={icon} size={18} />{label}</span>)}
              <span className={styles.more}>Ещё</span>
            </div>
            <Widgets connected={view !== "preview"} />
            <Accounts view={view} />
          </div>
        </main>
      </div>
      <AssistantBar value={question} />
      {children}
    </div>
  );
}
