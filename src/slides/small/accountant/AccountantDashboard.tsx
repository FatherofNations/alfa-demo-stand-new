import { Picture, type AssetName } from "@/components/Picture/Picture";
import styles from "./AccountantDashboard.module.css";
import { asset } from "@/lib/basePath";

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
  { title: "Зарплатный проект", art: "accountant/payroll-promo", tone: styles.blue },
  { title: "Выгодные условия", art: "accountant/card-promo", tone: styles.lilac },
  { title: "Выгодные условия", art: "accountant/cash-promo", tone: styles.lime },
] satisfies { title: string; art: AssetName; tone: string }[];

const tabs = ["Мои дела", "Сводка", "Счета на главной", "Обзор отрасли"];

const paymentTasks = [
  ["Оплатить", "3"],
  ["Подписать", "3"],
  ["Отправить", "2"],
  ["Черновики", "1"],
] as const;

function Icon({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- локальный SVG в координатах слайда
  return <img src={asset(`/svg/accountant/${name}.svg`)} alt="" width={size} height={size} draggable={false} className={className} />;
}

function Sidebar() {
  return (
    <aside className={styles.sidebar} data-part="sidebar">
      {/* eslint-disable-next-line @next/next/no-img-element -- логотип экспортирован одной SVG-композицией */}
      <img className={styles.logo} src={asset("/svg/accountant/logo.svg")} alt="Альфа-Бизнес" width={248} height={64} draggable={false} />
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

function Topbar() {
  return (
    <header className={styles.topbar} data-part="topbar">
      <span className={styles.topIcon}><Icon name="search-icon" /></span>
      <span className={styles.topDivider} />
      <div className={styles.notifications}>
        <span className={styles.topIcon}><Icon name="hdr-mail" /></span>
        <span className={styles.topIcon}><Icon name="hdr-bell" /></span>
      </div>
      <span className={styles.topDivider} />
      <div className={styles.company}>
        <Picture name="accountant/company" className={styles.companyImage} />
        <div>
          <strong>ООО «Умные и свободные»</strong>
          <span>Высоцкая А.И.</span>
        </div>
      </div>
      <span className={styles.topDivider} />
      <span className={styles.role}>
        <Picture name="accountant/avatar" className={styles.avatar} />
        Бухгалтер
      </span>
      <span className={styles.topDivider} />
      <span className={styles.topIcon}><Icon name="hdr-exit" /></span>
    </header>
  );
}

function Balance() {
  return (
    <section className={styles.balance} aria-label="Баланс">
      <div className={styles.balanceBody}>
        <strong className={styles.amount}>1&#8239;570&#8239;880,95&#8239;₽</strong>
        <div className={styles.offer}>
          <span className={`${styles.accountTile} ${styles.greenTile}`}><Icon name="curBalPlus" size={24} /></span>
          <div className={styles.accountCopy}>
            <div className={styles.offerHeading}>500&#8239;000&#8239;₽ <span>Доступно к подключению</span></div>
            <span>Переводите себе бесплатно</span>
          </div>
          <svg className={styles.close} viewBox="0 0 16 16" aria-hidden="true">
            <path d="m5 5 6 6m0-6-6 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>
        <div className={styles.accounts}>
          <div className={styles.account}>
            <span className={`${styles.accountTile} ${styles.rubleTile}`}><Icon name="curBalRub" size={24} /></span>
            <div className={styles.accountCopy}>Рублёвый счёт<span>··5370</span></div>
          </div>
          <div className={styles.account}>
            <span className={`${styles.accountTile} ${styles.cardTile}`}>
              <Picture name="accountant/business-one" className={styles.businessCard} />
            </span>
            <div className={styles.accountCopy}>Business One<span>··0363</span></div>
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
      <h2>Главное на сегодня</h2>
      <p>Расходы на логистику в этом месяце выросли на 12&#8239;%.</p>
      <p>Четыре платежа на 240&#8239;000&#8239;₽ ждут подписи. Банк проверил документы по двум переводам</p>
      <div className={styles.todayFoot}>
        <span className={styles.learnMore}>Узнать больше</span>
        <span className={styles.reactions}>
          {/* eslint-disable-next-line @next/next/no-img-element -- локальные иконки ассистента */}
          <img src={asset("/svg/assistant/action-dislike.svg")} alt="" width={20} height={20} draggable={false} />
          {/* eslint-disable-next-line @next/next/no-img-element -- локальные иконки ассистента */}
          <img src={asset("/svg/assistant/action-like.svg")} alt="" width={20} height={20} draggable={false} />
        </span>
      </div>
    </section>
  );
}

function Tasks() {
  return (
    <section className={styles.tasks} aria-label="Мои дела">
      <div className={styles.tabsRow}>
        <div className={styles.tabs}>
          {tabs.map((tab) => <span key={tab}>{tab}</span>)}
        </div>
        <div className={styles.tabOptions}>
          <span className={styles.visibility}>
            <Icon name="curTabloEye" size={28} />
            <Icon name="curTabloEyeOff" size={28} />
          </span>
          <Icon name="curTabloGear" />
        </div>
      </div>
      <div className={styles.taskGrid}>
        <div className={styles.pending}>
          <div className={styles.risk}>
            <strong>Важное</strong>
            <span>Риск блокировки<br />по ФЗ-115</span>
          </div>
          <ul className={styles.paymentTasks}>
            {paymentTasks.map(([label, count]) => (
              <li key={label}>{label}<strong>{count}</strong></li>
            ))}
          </ul>
        </div>
        <div className={styles.task}>
          <span>Изучить условия тарифа</span>
          <strong>+500 <Icon name="curBalCircleA" /></strong>
          <Picture name="accountant/tariff-task" className={styles.taskArt} />
        </div>
        <div className={`${styles.task} ${styles.prize}`}>
          <span>Супер-приз за 5 заданий</span>
          <strong>+2500 <Icon name="curBalCircleA" /></strong>
          <div className={styles.progress}>
            <Icon name="prize-stroke" size={50} />
            <Icon name="prize-progress" className={styles.progressArc} />
            <span>20%</span>
          </div>
          <Picture name="accountant/prize" className={`${styles.taskArt} ${styles.trophy}`} />
        </div>
        <div className={styles.task}>
          <span>Переводить без комиссии</span>
          <strong>+500 <Icon name="curBalCircleA" /></strong>
          <Picture name="accountant/transfer-task" className={styles.taskArt} />
        </div>
        <div className={styles.task}>
          <span>Проверить риски блокировок</span>
          <strong>+500 <Icon name="curBalCircleA" /></strong>
          <Picture name="accountant/pie-task" className={styles.taskArt} />
        </div>
      </div>
    </section>
  );
}

function AssistantBar() {
  return (
    <div className={styles.assistantBar} data-part="assistant-bar">
      <strong className={styles.assistantBrand}><Icon name="spotlight-dbc5c" size={28} />Альфа-Интеллект</strong>
      <div className={styles.assistantField}>
        <Icon name="paperclip-icon" size={24} />
        <span>Как открыть депозит</span>
        <Icon name="spotlight-69a3f" size={24} />
      </div>
      <span className={styles.support}><Icon name="support-icon" size={24} />Связь с банком</span>
    </div>
  );
}

export function AccountantDashboard({ className }: { className?: string }) {
  return (
    <div className={className ? `${styles.page} ${className}` : styles.page}>
      <div className={styles.workspace}>
        <Sidebar />
        <Topbar />
        <div className={styles.content} data-part="content">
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
              {promos.map(({ title, art, tone }) => (
                <div className={`${styles.promo} ${tone}`} key={art}>
                  <strong>{title}</strong>
                  <span>Новые условия<br />онлайн-инкассации</span>
                  <Picture name={art} className={styles.promoArt} />
                </div>
              ))}
            </div>
          </div>
          <Tasks />
        </div>
      </div>
      <AssistantBar />
    </div>
  );
}
