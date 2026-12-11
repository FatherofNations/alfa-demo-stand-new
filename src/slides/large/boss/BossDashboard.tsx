import { demoUser } from "@/lib/demoUser";
import { AssistantBar } from "@/components/assistant/AssistantBar";
import { Picture } from "@/components/Picture/Picture";
import { asset } from "@/lib/basePath";
import s from "./BossDashboard.module.css";

// В кадрах 4 и 5 верх контента находится на y=71 и y=−368.
export const BOSS_FEED_SCROLL = 439;

const companyLogoMask = `url("${asset("/svg/ksb/boss-company-mask.svg")}")`;
const companyLogosStyle = { maskImage: Array(4).fill(companyLogoMask).join(", ") };
const operationLogoStyle = { maskImage: `url("${asset("/svg/ksb/boss-operation-mask.svg")}")` };

function Icon({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={asset(`/svg/ksb/${name}.svg`)} alt="" width={size} height={size} className={className} draggable={false} />
  );
}

const menu = [
  ["services", "Все сервисы"],
  ["statement", "Выписка"],
  ["payments-in-progress", "Платежи в работе"],
  ["accounts", "Счета"],
  ["operations", "Лента операций"],
  ["new-payment", "Новый платёж"],
  ["deposit", "Депозиты"],
] as const;

function Topbar() {
  return (
    <header className={s.topbar} data-part="topbar">
      <div className={s.brand} data-flip="brand" role="img" aria-label="Альфа-Бизнес">
        <Icon name="logo" />
      </div>
      <div className={s.headerControls}>
        {["mail", "bell"].map((name) => (
          <span key={name} className={s.headerNotice}>
            <Icon name={name} size={24} />

          </span>
        ))}
        <span className={s.headerDivider} />
        <div className={s.companies}>
          <Picture name="ksb-boss/companies" className={s.companyLogos} style={companyLogosStyle} />
          <div>
            <p>Филиалы северо-запад</p>
            <p>Высоцкая А.И.</p>
          </div>
        </div>
        <span className={s.headerDivider} />
        <button type="button" className={s.role} data-role-button="">
          <Picture name="ksb-boss/portrait-boss" className={s.roleOrb} />
          Альфа-Босс
        </button>
        <span className={s.headerDivider} />
        <Icon name="exit" className={s.exit} />
      </div>
    </header>
  );
}

function Sidebar() {
  return (
    <aside className={s.sidebar} data-part="sidebar">
      {menu.map(([icon, label]) => (
        <div className={s.menuItem} key={icon}>
          <span className={icon === "deposit" ? s.depositIcon : undefined}><Icon name={icon} /></span>
          {label}
        </div>
      ))}
    </aside>
  );
}

const actions = [
  ["plus", "Новый продукт"],
  ["download-statement", "Скачать выписку"],
  ["import-payment", "Импорт платежей"],
  ["create-payment", "Создать платёж"],
] as const;

const taskCounts = [
  ["Оплатить", 1],
  ["Подписать", 1],
  ["Отправить", 1],
  ["Доработать", 0],
  ["Отклонённые", 0],
  ["Черновики", 1],
  ["В работе у банка", 0],
] as const;

const banners = [
  { image: "ksb-boss/rate", title: "Снижаем ставку", lines: ["По торговому", "эквайрингу за оборот"] },
  { image: "ksb-boss/guarantee", title: "До 300 000 000₽", lines: ["Онлайн гарантия", "до 10+ лет"] },
  { image: "ksb-boss/discount", title: "Скидка 33%", lines: ["Активные расчёты", "3 месяца — 2690 ₽"] },
] as const;

function BalancePanel() {
  return (
    <div className={s.hero} data-node-id="6853:207287">
      <div className={s.heroArt}><Picture name="ksb-boss/hero-background" /></div>
      <div className={s.balanceColumn}>
        <section className={s.balance} data-node-id="6853:207302">
          <h2>49 870 321,50 ₽</h2>
          <div className={s.transfer}>
            <span className={s.balanceTile}><Icon name="plus" size={24} /></span>
            <div>
              <p>5 000 000 ₽</p>
              <p className={s.balanceNote}>Кредит для бизнеса</p>
            </div>
          </div>
          <div className={s.balanceLinks}>
            <div>
              <span className={s.balanceTile}>
                <Icon name="products" />
              </span>
              <div><p>Мои продукты</p><p className={s.balanceNote}>Скоро платёж по кредиту</p></div>
            </div>
            <div>
              <span className={s.balanceTile}><Icon name="accounts" size={24} /></span>
              <div><p>Счета</p><p className={s.balanceNote}>5 счетов в рублях</p></div>
            </div>
          </div>
        </section>
        <div className={s.balanceFooter}><span>Реквизиты</span><span>Тариф</span></div>
      </div>

      <section className={s.tasks} data-node-id="6853:207291">
        <h2>Дела в работе</h2>
        <ul>
          {taskCounts.map(([label, count]) => (
            <li key={label} className={count === 0 ? s.noTasks : undefined}>
              {label}
              <span className={label === "Подписать" ? s.signCount : undefined}>{count}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className={s.banners}>
        {banners.map(({ image, title, lines }) => (
          <article key={image} className={s.banner}>
            <Picture name={image} className={s.bannerImage} />
            <h3>{title}</h3>
            {lines.map((line) => <p key={line}>{line}</p>)}
          </article>
        ))}
      </div>
    </div>
  );
}

const deals = [
  { title: "Кредитная линия невозобновляемая", amount: "4 000 000 ₽", company: "ООО «Центрсвет Бутово»", status: "На подпись", tone: "blue", step: "Шаг 2 из 5" },
  { title: "Лизинг", amount: "5 000 000 ₽", company: "ООО «Центрсвет Измайлово»", status: "Требуются данные", tone: "orange", step: "Шаг 2 из 5" },
  { title: "Открытие счёта", company: "ООО «Центрсвет Измайлово»", status: "Подключено", tone: "green", step: "Шаг 2 из 5" },
] as const;

function Deals() {
  return (
    <section className={s.deals} data-node-id="6853:207197">
      <h3 className={s.widgetHeading}>
        <span>Активные заявки <span className={s.dealCount}>9</span></span>
        <Icon name="chevron-right" />
      </h3>
      <div className={s.dealCards}>
        {deals.map((deal) => (
          <div className={s.deal} key={deal.title}>
            <div className={s.dealIcon}><Icon name={deal.tone === "green" ? "accounts" : "percent"} size={24} /></div>
            <h4>{deal.title}</h4>
            <p className={s.dealAmount}>{"amount" in deal ? deal.amount : "\u200b"}</p>
            <span className={s.dealStatus} data-tone={deal.tone}>{deal.status}</span>
            <p className={s.dealCompany}>{deal.company}</p>
            <div className={s.dealStep}>
              {deal.tone === "green" ? <Icon name="check" size={16} /> : <span className={s.progressRing} />}
              {deal.step}
            </div>
          </div>
        ))}
        <span className={s.dealNext}><Icon name="chevron-right" size={16} /></span>
      </div>
    </section>
  );
}

const riskLabels = ["Контрагенты", "Налоговые платежи", "Хозяйственные платежи", "Ещё 4 критерия"];

function Risk() {
  return (
    <section className={s.risk} data-node-id="6853:207431">
      <h3 className={s.widgetHeading}>Индикатор риска <Icon name="chevron-right" /></h3>
      <div className={s.gauge}>
        <svg viewBox="0 0 294 126" className={s.gaugeArc} aria-hidden="true">
          <path d="M27 126a121 121 0 0 1 240 0" fill="none" stroke="#edeef1" strokeWidth="4" />
          <path d="M27 126c8-65 59-115 120-115 41 0 73 18 98 50" fill="none" stroke="#ff4838" strokeWidth="4" strokeLinecap="round" />
          {[[50, 61], [147, 11], [245, 61]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="4.5" fill="#ff4838" stroke="white" strokeWidth="3" />
          ))}
        </svg>
        <div className={s.riskLevel}>
          <Icon name="flame" size={24} />
          <strong>Высокий риск</strong>
          <p>Действия компании нарушают<br />требования 115-ФЗ</p>
        </div>
      </div>
      <ul className={s.riskCriteria}>
        {riskLabels.map((label, index) => (
          <li key={label}>{label}{index < 3 && <span>{index < 2 ? "ϟ" : "!"}</span>}</li>
        ))}
      </ul>
    </section>
  );
}

const stories = [
  { image: "ksb-boss/story-money", label: <>Как получить<br />деньги<br />на бизнес</> },
  { image: "ksb-boss/story-summit", alt: "Альфа-Саммит" },
  { image: "ksb-boss/story-finance", label: <>Аналитика<br />финансов<br />в апреле</> },
  { image: "ksb-boss/story-credit", label: <>Льготный кредит<br />с господдержкой 💸</> },
] as const;

const companyBalances = [
  ["ООО «АНАЛИТИК РЕСЕЧ ГРУП»", "ksb-boss/company-1"],
  ["ООО «АУДИТОРСКИЕ РЕШЕНИЯ»", "ksb-boss/company-2"],
  ["ООО «ПРАВОВАЯ ПОДДЕРЖКА»", "ksb-boss/company-3"],
  ["ООО «УЧЕТ И ОТЧЕТНОСТЬ»", "ksb-boss/company-4"],
  ["ООО «ФИНАНСОВОЕ СОПРОВОЖДЕНИЕ»", "ksb-boss/company-5"],
  ["ООО «БИЗНЕС ПОДДЕРЖКА»", "ksb-boss/company-6"],
  ["ООО «ЭКСПЕРТНЫЙ ЦЕНТР»", "ksb-boss/company-7"],
  ["ООО «КОРПОРАТИВНЫЕ КОНСУЛЬТАЦИИНТР»", "ksb-boss/company-8"],
] as const;

function Companies() {
  return (
    <div className={s.companyGrid} data-node-id="7266:455128">
      {companyBalances.map(([company, icon]) => (
        <article className={s.companyCard} key={company}>
          <div className={s.companyCardHeading}>
            <div><h3 title={company}>{company}</h3><p>5 счетов</p></div>
            <Picture name={icon} className={s.companyCardIcon} />
          </div>
          <strong>2 000 000,00 RUB</strong>
          <p>450 000,00 USD</p>
        </article>
      ))}
    </div>
  );
}

function Overview({ balances }: { balances: boolean }) {
  return (
    <section className={s.overview} data-node-id="6853:207368" data-balances={balances}>
      <div className={s.tabs}>
        <div className={s.tabLabels}>
          <span data-current={!balances}>Сводка</span>
          <button type="button" data-boss-balances="" data-current={balances}>Остатки по компаниям</button>
        </div>
        <span className={s.visibility}>
          <span><Icon name="eye" /></span>
          <span><Icon name="eye-off" /></span>
        </span>
        <span className={s.widgetSettings}><Icon name="settings" /></span>
      </div>
      <div className={s.overviewPanels}>
        <div className={s.summaryPanel} inert={balances}>
          <div className={s.widgets}>
            <Deals />
            <Risk />
            <div className={s.stories}>
              {stories.map((story) => (
                <article key={story.image} className={s.story}>
                  <div className={s.storyInner}>
                    <Picture name={story.image} alt={"alt" in story ? story.alt : ""} className={s.storyImage} />
                    {"label" in story && <h3>{story.label}</h3>}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
        <div className={s.balancesPanel} inert={!balances}><Companies /></div>
      </div>
    </section>
  );
}

const advance = {
  title: "ООО «Центрсвет Бутово» → ООО «Умные и свободные»",
  details: "Аванс по договору №51/9-12 от 27.07.2023",
  amount: "−3 000,00 ₽",
  logo: "ksb-boss/logo-svet",
} as const;

const operationGroups = [
  {
    date: "10 августа",
    rows: [
      { ...advance, status: "Исполнен", tone: "green", reference: "№63677, Т-Банк, ·· 9909" },
      {
        title: "ИП «Костин Иван Федорович» → ООО «Центрсвет Измайлово»",
        details: "Перевод себе в Альфа-Банк",
        amount: "+1 234 567,00 ₽",
        logo: "ksb-boss/logo-kostin",
        status: "Исполнен",
        tone: "green",
        reference: "№105, Альфа-Банк, ·· 5370",
      },
      {
        title: "ООО «Центрсвет Бутово» → АО «Альфа-Банк»",
        details: "Комиссия за SMS-оповещение за август 2025 Согласно тарифам Банка ИП Костин Иван Федорович",
        amount: "−1 000,00 ₽",
        logo: "ksb-boss/logo-alfa",
        status: "Отклонён",
        tone: "red",
        reference: "№87896",
      },
    ],
  },
  {
    date: "9 августа",
    rows: [{ ...advance, status: "На подпись", tone: "blue", reference: "№ 105, Т-Банк, ·· 9909" }],
  },
] as const;

function Operations() {
  return (
    <section className={s.feed} data-node-id="6853:207490">
      <h2>Лента операций</h2>
      <div className={s.filters}>
        <span className={s.period}>
          <Icon name="chevron-right" className={s.previousMonth} />
          Декабрь
          <Icon name="chevron-right" />
          <Icon name="calendar" />
        </span>
        <span className={s.search}><Icon name="search" size={16} />Контрагент, ИНН, назначение платежа или номер счёта</span>
      </div>
      <div className={s.operationTable}>
        {operationGroups.map(({ date, rows }) => (
          <section className={s.operationGroup} key={date}>
            <h3>{date}</h3>
            {rows.map(({ title, details, amount, logo, status, tone, reference }) => (
              <div className={s.operation} key={reference}>
                <span className={s.checkbox} aria-hidden="true" />
                <Picture name={logo} className={s.operationLogo} style={operationLogoStyle} />
                <div className={s.operationDetails}>
                  <h4>{title}</h4>
                  <p>{details}</p>
                  <p className={s.operationReference}>{reference}</p>
                </div>
                <span className={s.operationStatus} data-tone={tone}>{status}</span>
                <strong className={amount.startsWith("+") ? s.income : undefined}>{amount}</strong>
                <span className={s.operationMore} aria-hidden="true">•••</span>
              </div>
            ))}
          </section>
        ))}
        <span className={s.showMore}>Показать ещё</span>
      </div>
    </section>
  );
}

const modes = [
  {
    id: "boss",
    title: "Альфа-Босс",
    image: "ksb-boss/portrait-boss",
    text: <>Делегируйте задачи, следите за финансами<br />и решайте любые вопросы в чате с менеджером</>,
  },
  {
    id: "expert",
    title: "Финансовый эксперт",
    image: "ksb-boss/portrait-expert",
    text: <>Ведите операционный учёт, готовьте<br />документы, отправляйте ведомости и платежи</>,
  },
] as const;

function ModePopover() {
  return (
    <aside className={s.popover} data-popover="mode" data-node-id="6875:247265">
      <div className={s.modeList}>
        <h2>Режим главной</h2>
        {modes.map(({ id, title, image, text }) => (
          <div className={s.mode} data-mode={id} key={id}>
            <Picture name={image} className={s.modePortrait} />
            <div className={s.modeDescription}><h3>{title}</h3><p>{text}</p></div>
            {id === "boss" && <Icon name="check" size={17} className={s.selectedMode} />}
          </div>
        ))}
      </div>
      <div className={s.personalized}>
        <Picture name="ksb-boss/personalized" className={s.personalizedImage} />
        <h3>Персонализированный банк <span>БЕТА</span></h3>
        <p>Мы уже подстроили главную под ваши задачи и дальше шаг за шагом будем делать сервис ещё удобнее именно для вас</p>
      </div>
    </aside>
  );
}

export function BossDashboard({
  className,
  scrollY = 0,
  modePopover = false,
  balances = false,
  bar = true,
}: {
  className?: string;
  scrollY?: number;
  modePopover?: boolean;
  balances?: boolean;
  bar?: boolean;
}) {
  return (
    <div className={className ? `${s.page} ${className}` : s.page}>
      <div className={s.frame}>
        <Topbar />
        <Sidebar />
        <main className={s.content} data-part="content" style={{ transform: `translateY(${-scrollY}rem)` }}>
          <h1>Добрый день, {demoUser.firstNameAndPatronymic}!</h1>
          <div className={s.quickActions}>
            {actions.map(([icon, label]) => <span key={icon}><Icon name={icon} />{label}</span>)}
            <span>Ещё</span>
          </div>
          <BalancePanel />
          <Overview balances={balances} />
          <Operations />
        </main>
        {modePopover && <ModePopover />}
      </div>
      {bar && <AssistantBar />}
    </div>
  );
}
