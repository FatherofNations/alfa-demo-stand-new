import { demoUser } from "@/lib/demoUser";
import { AssistantBar } from "@/components/assistant/AssistantBar";
import type { ReactNode } from "react";
import { Picture, type AssetName } from "@/components/Picture/Picture";
import { asset } from "@/lib/basePath";
import { TabPanels } from "./TabPanels";
import { StartWidgets } from "./tabs/StartWidgets";
import { TariffsWidgets } from "./tabs/TariffsWidgets";
import styles from "./AccountantDashboard.module.css";

/**
 * Экран 7 (Figma 84): вкладки «Сводка / С чего начать / Тарифы и подписки» поднимаются к верху
 * экрана (текст вкладок на y≈167 кадра, как в Figma 84). Отсчёт от верха — на высоком экране снизу больше видно
 * ленты операций.
 */
export const ACCOUNTANT_SCROLL = 386;

const services = [
  ["nav-all", "Все сервисы"],
  ["nav-bonus", "Альфа-Выгодно"],
] as const;

const menu = [
  ["nav-statement", "Выписка"],
  ["nav-progress", "Платежи в работе"],
  ["nav-pay", "Новый платёж"],
  ["wallet", "Зарплатный проект"],
  ["nav-import", "Импорт реестров"],
  ["accountant-chrome-0-imgSafeDeposit", "Накопления"],
] as const;

const quickActions = [
  ["curQaImport", "Импорт платежей"],
  ["curQaStatement", "Скачать выписку"],
  ["curQaCreatePay", "Создать платёж"],
  ["deposit", "Открыть депозит"],
  ["template", "Платёж по шаблону"],
] as const;

const promos = [
  { title: "Накопительный счёт", description: <>Лизинг, бизнес-карты<br />и другие продукты</>, art: "accountant/savings-banner", tone: styles.savings },
  { title: "До 300 000 000₽", description: "Онлайн-гарантия до 10+ лет", art: "accountant/guarantee-banner", tone: styles.guarantee },
  { title: "Кредитная карта", description: "Льготный период 60 дней", art: "accountant/credit-card-banner", tone: styles.creditCard },
] satisfies { title: string; description: ReactNode; art: AssetName; tone: string }[];

/** «Мультибанк» убран из прототипа */
export const ACCOUNTANT_TABS = ["Сводка", "С чего начать", "Тарифы и подписки"] as const;
const riskCriteria = ["Контрагенты", "Налоговые платежи", "Хозяйственные платежи"];

const counterparties = [
  { name: "Koven Home", image: "accountant/koven-home", flagged: true },
  { name: "АвтоГарант", image: "accountant/auto-garant" },
  { name: "Интерьер Решения", image: "accountant/interior-solutions" },
  { name: "Арт-Флора", image: "accountant/art-flora" },
] satisfies { name: string; image: AssetName; flagged?: boolean }[];

const turnoverTotals = [
  { amount: "158 970,22 ₽", label: "Поступления", color: styles.income },
  { amount: "72 309,13 ₽", label: "Списания", color: styles.outcome },
];

const turnoverBars = [[70, 30], [78, 40], [2, 2], [2, 2], [2, 2]];
const turnoverTicks = [90, 60, 30, 0];

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- локальный SVG для статичного слайда
  return <img src={asset(`/svg/accountant/${name}.svg`)} alt="" width={size} height={size} draggable={false} />;
}

const roles = [
  {
    title: "Предприниматель",
    portrait: "accountant/avatar-entrepreneur",
    description: "Легкий интерфейс для ведения бизнеса",
  },
  {
    title: "Бухгалтер",
    portrait: "accountant/avatar-accountant",
    description: <>Продвинутый интерфейс для работы<br />с финансами</>,
    selected: true,
  },
] satisfies { title: string; portrait: AssetName; description: ReactNode; selected?: boolean }[];

/**
 * Dropdown «Вид главной» (Figma 6953:181630 в кадре 6853:213016). Сверстан в размерах компонента
 * (ширина 468) и увеличен до размера на макете (×1.0825 к дашборду) — см. .roleScale.
 */
function RolePopover() {
  return (
    <aside className={styles.rolePopover} data-popover="role" data-node-id="6953:181630">
      <div className={styles.roleScale}>
        <div className={styles.roleList}>
          <h2>Вид главной</h2>
          {roles.map(({ title, portrait, description, selected }) => (
            <div className={styles.roleOption} key={title} data-role={title} aria-current={selected || undefined}>
              <span className={styles.rolePortrait}>
                <Picture name={portrait} />
              </span>
              <div className={styles.roleDescription}>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
              {selected && (
                // eslint-disable-next-line @next/next/no-img-element -- локальный SVG для статичного слайда
                <img className={styles.roleCheck} src={asset("/svg/accountant/checkmark.svg")} alt="" width={24} height={24} draggable={false} />
              )}
            </div>
          ))}
        </div>
        <div className={styles.personalized}>
          <Picture name="accountant/role-banner" className={styles.personalizedImage} />
          <h3>Персонализированный банк <span>Бета</span></h3>
          <p>Мы уже подстроили главную под ваши задачи и дальше шаг за шагом будем делать сервис ещё удобнее именно для вас</p>
        </div>
      </div>
    </aside>
  );
}

function Topbar({ rolePopover }: { rolePopover: boolean }) {
  return (
    <header className={styles.topbar} data-part="topbar">
      {/* eslint-disable-next-line @next/next/no-img-element -- логотип экспортирован одной SVG-композицией */}
      <img className={styles.logo} src={asset("/svg/accountant/logo.svg")} alt="Альфа-Бизнес" width={248} height={64} draggable={false} data-flip="brand" />
      <div className={styles.topControls}>
        <div className={styles.notifications}>
          <span className={styles.topIcon}><Icon name="hdr-mail" /></span>
          <span className={styles.topIcon}><Icon name="hdr-bell" /></span>
        </div>
        <span className={styles.topDivider} />
        <div className={styles.company}>
          <Picture name="accountant/company" className={styles.companyImage} />
          <div>
            <strong>ООО «Умные и свободные»</strong>
            <span>{demoUser.surnameWithInitials}</span>
          </div>
        </div>
        <span className={styles.topDivider} />
        <div className={styles.roleSlot}>
          <span className={styles.role} data-role-button="">
            <Picture name="accountant/avatar-accountant" className={styles.avatar} alt={demoUser.firstName} />
            Бухгалтер
          </span>
          {rolePopover && <RolePopover />}
        </div>
        <span className={styles.topDivider} />
        <span className={styles.topIcon}><Icon name="hdr-exit" /></span>
      </div>
    </header>
  );
}

function Sidebar() {
  return (
    <aside className={styles.sidebar} data-part="sidebar">
      <ul className={styles.navList}>
        {services.map(([icon, label]) => (
          <li key={icon}><Icon name={icon} />{label}</li>
        ))}
      </ul>
      <div className={styles.menuDivider} />
      <ul className={`${styles.navList} ${styles.menu}`}>
        {menu.map(([icon, label]) => (
          <li key={icon}><Icon name={icon} />{label}</li>
        ))}
      </ul>
      <span className={styles.menuSettings}><Icon name="nav-gear" />Настроить меню</span>
    </aside>
  );
}

function Balance() {
  return (
    <section className={styles.balance} aria-label="Баланс">
      <div className={styles.balanceBody}>
        <strong className={styles.amount}>1 570 880,95 ₽</strong>
        <div className={styles.offer}>
          <span className={`${styles.accountTile} ${styles.greenTile}`}><Icon name="curBalPlus" size={24} /></span>
          <div className={styles.accountCopy}>
            <div className={styles.offerHeading}>500 000 ₽ <span>Доступно к подключению</span></div>
            <span>Переводите себе бесплатно</span>
          </div>
          <span className={styles.offerClose}><Icon name="offer-close" size={16} /></span>
        </div>
        <div className={styles.accounts}>
          <div className={styles.account}>
            <span className={`${styles.accountTile} ${styles.rubleTile}`}><Icon name="curBalRub" size={24} /></span>
            <div className={styles.accountCopy}>Рублёвый счёт<span>·· 5370</span></div>
          </div>
          <div className={styles.account}>
            <span className={`${styles.accountTile} ${styles.cardTile}`}>
              <Picture name="accountant/business-one" className={styles.businessCard} />
            </span>
            <div className={styles.accountCopy}>Business One<span>·· 0363</span></div>
          </div>
        </div>
      </div>
      <div className={styles.balanceFoot}>
        <span>Реквизиты</span>
        <span>Тарифы и подписки</span>
        <strong>100 <Icon name="curBalCircleA" /></strong>
      </div>
    </section>
  );
}

function Today() {
  return (
    <section className={styles.today}>
      <Icon name="spotlight-dbc5c" size={32} />
      <h2>Поступления растут быстрее расходов</h2>
      <p>За квартал поступления выросли на 24%, а расходы — на 8%</p>
      {/* подсказки-действия Альфа-Интеллекта (Figma, экран 6) */}
      <ul className={styles.todayLinks}>
        <li><Icon name="arrow-right-desc" />Сравнить кварталы</li>
        <li><Icon name="arrow-right-desc" />Разложить по категориям</li>
      </ul>
      <span className={styles.learnMore}>Узнать больше</span>
    </section>
  );
}

function SummaryTabs({ active }: { active: number }) {
  return (
    <div className={styles.tabsRow}>
      <ul className={styles.tabs}>
        {ACCOUNTANT_TABS.map((tab, i) => (
          <li key={tab} data-tab={tab} aria-current={i === active || undefined}>{tab}</li>
        ))}
      </ul>
      <div className={styles.tabOptions}>
        <span className={styles.visibility}>
          <span><Icon name="curTabloEye" size={28} /></span>
          <span><Icon name="curTabloEyeOff" size={28} /></span>
        </span>
        <span className={styles.tabSettings}><Icon name="curTabloGear" /></span>
      </div>
    </div>
  );
}

function Widget({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.widget}>
      <h2>{title}<Icon name="widget-chevron" /></h2>
      {children}
    </section>
  );
}

function RiskWidget() {
  return (
    <Widget title="Индикатор риска">
      <div className={styles.riskGauge}>
        <div className={styles.gaugeArt}><Icon name="risk-gauge" size={294} /></div>
        <Icon name="risk-cup" size={24} />
        <strong>Низкий риск</strong>
        <p>Действия компании<br />не нарушают требования 115-ФЗ</p>
      </div>
      <ul className={styles.riskCriteria}>
        {riskCriteria.map((label) => (
          <li key={label}>{label}<Icon name="risk-check" /></li>
        ))}
        <li className={styles.muted}>Ещё 4 критерия</li>
      </ul>
    </Widget>
  );
}

function TurnoverWidget() {
  return (
    <Widget title="Обороты за сентябрь">
      <div className={styles.turnoverTotals}>
        {turnoverTotals.map(({ amount, label, color }) => (
          <div className={styles.metric} key={label}>
            <strong>{amount}</strong>
            <span>{label}<i className={`${styles.metricDot} ${color}`} /></span>
          </div>
        ))}
      </div>
      <div className={styles.chart} aria-label="Обороты с 1 по 30 сентября, тыс. ₽">
        <span className={styles.chartUnit}>тыс ₽</span>
        <div className={styles.chartGrid}>
          {turnoverTicks.map((tick) => <div key={tick}><span>{tick}</span></div>)}
        </div>
        <div className={styles.chartBars}>
          {turnoverBars.map(([incoming, outgoing], index) => (
            <div key={index} className={styles.barGroup}>
              <span className={index < 3 ? styles.income : styles.emptyBar} style={{ height: `${incoming}rem` }} />
              <span className={index < 3 ? styles.outcome : styles.emptyBar} style={{ height: `${outgoing}rem` }} />
            </div>
          ))}
        </div>
        <div className={styles.chartDates}><span>1 сен</span><span>30 сен</span></div>
      </div>
    </Widget>
  );
}

function CounterpartiesWidget() {
  return (
    <Widget title="Контрагенты">
      <ul className={styles.counterparties}>
        {counterparties.map(({ name, image, flagged }) => (
          <li key={name}>
            <Picture name={image} className={styles.counterpartyLogo} />
            <div>
              <strong>{name}</strong>
              <span>ИНН 744814607935</span>
            </div>
            <Icon name={flagged ? "counterparty-alert" : "counterparty-check"} size={24} />
          </li>
        ))}
      </ul>
      <p className={styles.counterpartiesNote}>Ещё 12 контрагентов</p>
    </Widget>
  );
}

function LoansWidget() {
  return (
    <Widget title="Кредиты">
      <div className={styles.metric}>
        <strong>1 500 900,21 ₽</strong>
        <span>Осталось выплатить</span>
      </div>
      <div className={styles.loanStatus}>
        <Icon name="loan-check" />
        <strong>Всё оплачено</strong>
        <span>Просрочек нет — так держать</span>
      </div>
    </Widget>
  );
}

type FeedRow = {
  logo: AssetName;
  title: string;
  description: string;
  reference: string;
  status: "done" | "rejected" | "sign";
  amount: string;
  positive?: boolean;
};

const STATUS_LABEL = { done: "исполнен", rejected: "отклонён", sign: "на подпись" } as const;

const centrsvetAdvance = {
  logo: "accountant/feed-centrsvet",
  title: "ООО «Центрсвет Бутово» → ООО «Умные и свободные»",
  description: "Аванс по договору №51/9-12 от 27.07.2023",
  amount: "−3 000,00 ₽",
} as const;

/** Лента операций (Figma 7039:125008) */
const feedDays: { date: string; rows: FeedRow[] }[] = [
  {
    date: "10 августа",
    rows: [
      { ...centrsvetAdvance, reference: "№63677, Т-Банк, ·· 9909", status: "done" },
      {
        logo: "accountant/feed-kostin",
        title: "ИП «Костин Иван Федорович» → ООО «Центрсвет Измайлово»",
        description: "Перевод себе в Альфа-Банк",
        reference: "№105, Альфа-Банк, ·· 5370",
        status: "done",
        amount: "+1 234 567,00 ₽",
        positive: true,
      },
      {
        logo: "accountant/feed-bank",
        title: "ООО «Центрсвет Бутово» → АО «Альфа-Банк»",
        description: "Комиссия за SMS-оповещение за август 2025 Согласно тарифам Банка ИП Костин Иван Федорович",
        reference: "№87896",
        status: "rejected",
        amount: "−1 000,00 ₽",
      },
    ],
  },
  {
    date: "9 августа",
    rows: [{ ...centrsvetAdvance, reference: "№ 105, Т-Банк, ·· 9909", status: "sign" }],
  },
];

function OperationsFeed() {
  return (
    <section className={styles.feed} aria-label="Лента операций" data-node-id="7039:125008">
      <h2 className={styles.feedTitle}>Лента операций</h2>
      <div className={styles.feedFilters}>
        <span className={styles.feedTag}><Icon name="feed-calendar" />Период</span>
        <span className={styles.feedSearch}>
          <Icon name="feed-search" size={16} />
          Контрагент, ИНН, назначение платежа или номер счёта
        </span>
        <span className={styles.feedFilter}><Icon name="feed-sliders" size={16} /></span>
        <span className={styles.feedDownload}>Скачать<Icon name="feed-chevron" size={16} /></span>
      </div>
      <div className={styles.feedTable}>
        {feedDays.map(({ date, rows }) => (
          <div className={styles.feedDay} key={date}>
            <h3>{date}</h3>
            {rows.map((row) => (
              <div className={styles.feedRow} key={row.reference}>
                <span className={styles.feedCheckbox} aria-hidden="true" />
                <Picture name={row.logo} className={styles.feedLogo} />
                <div className={styles.feedText}>
                  <strong>{row.title}</strong>
                  <span>{row.description}</span>
                  <small>{row.reference}</small>
                </div>
                <span className={styles.feedStatus} data-status={row.status}>{STATUS_LABEL[row.status]}</span>
                <strong className={styles.feedAmount} data-positive={row.positive || undefined}>{row.amount}</strong>
                <Icon name="feed-dots" size={24} />
              </div>
            ))}
          </div>
        ))}
        <span className={styles.feedMore}>Показать ещё</span>
      </div>
    </section>
  );
}

export function AccountantDashboard({
  className,
  scrollY = 0,
  rolePopover = false,
  bar = true,
  tab = 0,
}: {
  className?: string;
  scrollY?: number;
  /** Открытая вкладка: 0 — «Сводка», 1 — «С чего начать», 2 — «Тарифы и подписки» */
  tab?: number;
  rolePopover?: boolean;
  /** Строка «Альфа-Интеллект» внизу; при приближении её рисуют вне камеры — она не увеличивается */
  bar?: boolean;
}) {
  return (
    <div className={className ? `${styles.page} ${className}` : styles.page}>
      <div className={styles.workspace}>
        <Topbar rolePopover={rolePopover} />
        <Sidebar />
        <main className={styles.content} data-part="content" style={{ transform: `translateY(${-scrollY}rem)` }}>
          <div className={styles.quickActions}>
            {quickActions.map(([icon, label]) => (
              <span key={icon}><Icon name={icon} />{label}</span>
            ))}
            <span>Ещё</span>
          </div>
          <div className={styles.overview}>
            <Balance />
            <Today />
            <div className={styles.promos}>
              {promos.map(({ title, description, art, tone }) => (
                <div className={`${styles.promo} ${tone}`} key={art}>
                  <strong>{title}</strong>
                  <span>{description}</span>
                  <Picture name={art} className={styles.promoArt} />
                </div>
              ))}
            </div>
          </div>
          <SummaryTabs active={tab} />
          <TabPanels active={tab} className={styles.tabPanels}>
            <div className={styles.widgets}>
              <RiskWidget />
              <TurnoverWidget />
              <CounterpartiesWidget />
              <LoansWidget />
            </div>
            <StartWidgets />
            <TariffsWidgets />
          </TabPanels>
          <OperationsFeed />
        </main>
      </div>
      {bar && <AssistantBar />}
    </div>
  );
}
