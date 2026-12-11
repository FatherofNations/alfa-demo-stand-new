"use client";

import { AssistantBar } from "@/components/assistant/AssistantBar";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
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
const menu = [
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
    amount: "300",
    note: "пул активен",
    barClass: styles.poolProgress,
  },
  {
    title: "Расширенное БСК",
    subtitle: "4 контракта",
    amount: "78,2",
    note: "проведённые платежи",
    barClass: styles.contractProgress,
  },
];
const tabs = ["Счета", "Заявки", "Операции", "Кредиты"];
const groupLabels = { companies: "По компаниям", banks: "По банкам", currencies: "По валютам" };
export type AccountView = "preview" | "connected" | "banks" | "salary";
type Summary = "healthy" | "deposit" | "salary";
const columns = ["Название", "Входящий", "Поступления", "Списания", "Исходящий", "Доступно"];

type Account = { id: string; bank: string; yuan?: boolean; amounts: string[] };

/** Компании филиала и их счета: «Доступно» по счетам складывается в сумму компании */
type AccountGroup = { name: string; logo: string; total: string; accounts: Account[] };

const companies: AccountGroup[] = [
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

const [vankor] = companies;
const bankGroups: AccountGroup[] = [
  {
    name: "Альфа-Банк",
    logo: "expert-alfa",
    total: "76 925 000,00 ₽  ·  5 345 000,00 ¥",
    accounts: [
      vankor.accounts[0],
      vankor.accounts[3],
      { id: "0086541", bank: "alfa", amounts: ["23 480 000", "15 920 000", "18 350 000", "21 050 000", "21 050 000"] },
      { id: "0092768", bank: "alfa", amounts: ["6 715 000", "3 208 000", "4 923 000", "5 000 000", "4 850 000"] },
      vankor.accounts[4],
    ],
  },
  {
    name: "ВТБ",
    logo: "expert-vtb",
    total: "24 925 000,00 ₽",
    accounts: companies.flatMap(({ accounts }) => accounts.filter(({ bank }) => bank === "vtb")),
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
          {["mail", "bell"].map((name) => <span className={styles.headerIcon} data-flip={name} key={name}><Icon name={name} /></span>)}
        </div>
        <span className={styles.headerDivider} data-flip="divider-company" />
        <div className={styles.company} data-flip="company">
          <div className={styles.companyMarks}><Picture name="ksb-expert/company-marks" className={styles.marksImage} /></div>
          <div>
            Филиалы северо-запад
            <div className={styles.companyPerson}>Высоцкий В.В.</div>
          </div>
        </div>
        <span className={styles.headerDivider} data-flip="divider-role" />
        <span className={styles.expert} data-flip="role">
          <Picture name="ksb-expert/expert-avatar" className={styles.avatar} alt="" />
          Финансовый эксперт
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

function SummaryCard({ summary }: { summary: Summary }) {
  if (summary === "healthy") {
    return (
      <article className={`${styles.widget} ${styles.healthy}`} data-node-id="7274:458305">
        <div className={styles.summaryLabel}>Сводка от ИИ</div>
        <h2>Дела идут хорошо</h2>
        <p>на основе 15 критериев</p>
        <Picture name="ksb-expert/summary-orb" className={styles.healthyOrb} />
      </article>
    );
  }

  return summary === "deposit" ? (
    <button type="button" className={`${styles.widget} ${styles.depositSummary}`} data-summary="" data-node-id="7278:469113">
      <Icon name="assistant" size={32} />
      <strong>Через три дня<br />продлятся 23 млн ₽</strong>
      <span>Рассчитал, как сохранить<br />деньги для погашения<br />кредита.</span>
    </button>
  ) : (
    <button type="button" className={`${styles.widget} ${styles.summary}`} data-summary="">
      <span className={styles.summaryLabel}>Сводка от ИИ</span>
      <Icon name="assistant" size={32} className={styles.summaryIcon} />
      <strong>Завтра зарплата</strong>
      <span className={styles.salaryNote}>На зарплатном счёте<br />не хватает 2,8 млн ₽. Выплата маркетплейса ожидается позже</span>
    </button>
  );
}

function Widgets({ summary }: { summary: Summary }) {
  return (
    <div className={styles.widgets}>
      <SummaryCard summary={summary} />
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
            <strong>{balance.amount} млн ₽</strong>
            <p>{balance.note}</p>
            <div className={`${styles.progress} ${balance.barClass}`} aria-hidden="true"><span /><span /></div>
          </div>
        </article>
      ))}
      <article className={`${styles.widget} ${styles.payroll}`}>
        <Picture name="ksb-expert/salary-art" className={styles.payrollArt} />
        <h2>Зарплатный проект</h2>
        <p className={styles.widgetSubtitle}>
          Новые условия<br />для вашего<br />бизнеса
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
            // рекламный фильтр до подключения (Figma 7274:457893): пунктир 5/5 и плюсик в углу
            <span className={styles.previewFrame} aria-hidden="true">
              <svg className={styles.previewDash}>
                <rect x="0.5" y="0.5" rx="7.5" />
              </svg>
              <svg className={styles.previewPlus} viewBox="0 0 16 16">
                <path d="M8 1v14M1 8h14" />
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
  const records = active === "banks" ? bankGroups : companies;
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
                      {company.logo === "expert-alfa" ? (
                        <span className={styles.alfaMark}><Icon name="hdr-logo-a" folder="assistant" size={16} /></span>
                      ) : <Icon name={company.logo} size={24} />}
                      <span className={styles.groupTitle}>{`${company.name}  ·  ${company.total}`}</span>
                    </span>
                  </th>
                </tr>
                {company.accounts.map(({ id, bank, yuan, amounts }, index) => (
                  <tr className={styles.accountRow} key={id}>
                    <td>{index + 1}</td>
                    <th scope="row">
                      <span>{view === "salary" && <Icon name={`expert-${bank}`} size={16} />}{yuan ? "Юаневый" : "Рублёвый"} счёт · {id}</span>
                    </th>
                    {amounts.map((amount, column) => <td key={column}>{amount},00 {yuan ? "¥" : "₽"}</td>)}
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
  summary = "healthy",
  view = "preview",
  children,
}: {
  className?: string;
  summary?: Summary;
  view?: AccountView;
  children?: ReactNode;
}) {
  return (
    <div className={`${styles.page} ${className ?? ""}`} data-account-view={view} data-expert-summary={summary}>
      <div className={styles.frame} inert={!!children}>
        <Topbar />
        <Sidebar settings={view === "banks" || view === "salary"} />
        <main className={styles.content} data-part="content">
          <div className={styles.actions}>
            {actions.map(([label, icon]) => <span key={label}><Icon name={icon} size={18} />{label}</span>)}
            <span className={styles.more}>Ещё</span>
          </div>
          <Widgets summary={summary} />
          <Accounts view={view} />
        </main>
      </div>
      <AssistantBar />
      {children}
    </div>
  );
}
