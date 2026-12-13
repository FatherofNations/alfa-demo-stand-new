"use client";

import { demoUser } from "@/lib/demoUser";
import { EntrepreneurSidebar } from "../home/HomeDashboard";
import type { ExchangeBalance } from "../benefits/exchange";
import { useEffect, useState, type ReactNode } from "react";
import { Picture } from "@/components/Picture/Picture";
import styles from "./Dashboard.module.css";
import { Entrance } from "@/components/motion/Entrance";
import prompt from "./Prompt.module.css";
import { asset } from "@/lib/basePath";

type DashboardNotice = {
  icon: "salary" | "invoice" | "points";
  text: string;
  action: string;
};

const primaryMenu = [
  ["Все сервисы", "services"],
  ["Альфа-Выгодно", "loyalty"],
  ["Новый платёж", "plus"],
  ["Лента операций", "operations"],
  ["Платежи в работе", "working-payments"],
  ["Ещё", "down"],
] as const;

const secondaryMenu = [
  ["Госзакупки", "procurement"],
  ["Депозиты", "deposits"],
] as const;

const quickActions = [
  "Перевести в Альфу",
  "Импорт платежей",
  "Импорт платежей",
  "Импорт платежей",
];

/** Порядок — как в Figma: первый баннер — кадр видео-вступления (в него сжимается видео экрана 3) */
const offers = [
  {
    kind: "acquiring",
    title: "Снижаем ставку",
    copy: "По торговому эквайрингу за оборот",
  },
  {
    kind: "guarantee",
    title: "До 300 000 000 ₽",
    copy: (
      <>
        Онлайн-гарантия
        <br />
        до 10+ лет
      </>
    ),
  },
  {
    kind: "discount",
    title: "Скидка 33%",
    copy: (
      <>
        Активные расчёты
        <br />3 месяца — 2690 ₽
      </>
    ),
  },
] as const;

type OfferKind = (typeof offers)[number]["kind"];

const taskStates = ["Оплатить", "Подписать", "Отправить", "Доработать"];

const onboarding = [
  ["tariff", "Изучить условия тарифа"],
  ["protection", "Защитить бизнес от блокировок"],
] as const;

function Icon({
  name,
  width = 20,
  height = 20,
  alt = "",
  className,
}: {
  name: string;
  width?: number;
  height?: number;
  alt?: string;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- локальные SVG уже экспортированы в нужных размерах
    <img
      src={asset(`/svg/dashboard/${name}.svg`)}
      alt={alt}
      width={width}
      height={height}
      className={className}
      draggable={false}
    />
  );
}

function Sidebar() {
  return (
    <aside className={styles.sidebar} data-part="sidebar">
      <div className={styles.brand} data-flip="brand">
        <span className={styles.bankMark}>
          <Icon name="bank-mark" width={24} height={24} />
        </span>
        <Icon
          name="wordmark"
          alt="Альфа-Бизнес"
          width={123}
          height={16}
          className={styles.wordmark}
        />
      </div>
      <div className={styles.balances}>
        <div className={styles.balance}>
          <span className={styles.balanceIcon}>
            <Icon name="balance-ruble" />
          </span>
          <div className={styles.balanceDetails}>
            <strong>570 880,95 ₽</strong>
            <p>1 счёт</p>
          </div>
          <span className={styles.balanceAddon}>
            <Icon
              name="cards-stack"
              width={28}
              height={20}
              className={styles.cardsStack}
            />
            <span className={styles.cardCover}>
              <Picture name="dashboard/card-silver" />
              <Picture name="dashboard/card-red" />
              <Picture name="dashboard/card-mir" />
            </span>
          </span>
        </div>
        <div className={styles.balance}>
          <span className={styles.balanceIcon}>
            <Icon name="balance-percent" />
          </span>
          <div className={styles.balanceDetails}>
            <strong>5 000 000 ₽</strong>
            <p>
              Бесплатно на тарифе
              <br />
              Быстрое развитие
            </p>
          </div>
          <span className={styles.balanceAddon}>
            <Icon name="close" />
          </span>
        </div>
      </div>
      <div className={styles.sidebarRule} />
      <nav className={styles.sidebarNav} aria-label="Разделы">
        <ul>
          {primaryMenu.map(([label, icon]) => (
            <li className={styles.navItem} key={icon}>
              <Icon name={icon} />
              {label}
              {icon === "loyalty" && (
                <span className={styles.loyalty}>
                  100 <Icon name="points" />
                </span>
              )}
            </li>
          ))}
        </ul>
        <div className={styles.navRule} />
        <ul>
          {secondaryMenu.map(([label, icon]) => (
            <li className={styles.navItem} key={icon}>
              <span className={styles.navOutline}>
                <Picture name="dashboard/outlined-tile" />
                <Icon name={icon} />
              </span>
              {label}
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}

function AccountBar() {
  return (
    <header className={styles.topbar} data-part="topbar" aria-label="Профиль">
      <div className={styles.shortcuts}>
        <span className={styles.accountIcon} data-flip="mail">
          <Icon name="mail" alt="Письма" />
        </span>
        <span className={styles.accountIcon} data-flip="bell">
          <Icon name="bell" alt="Уведомления" />
        </span>
      </div>
      {/* разделители — как в шапке ассистента: при подъёме чата перелетают на свои места */}
      <span className={styles.accountDivider} data-flip="divider-company" />
      <div className={styles.company} data-flip="company">
        <Picture name="dashboard/company" className={styles.companyMark} />
        <div>
          <strong>ООО «Умные и свободные»</strong>
          <small>{demoUser.surnameWithInitials}</small>
        </div>
      </div>
      <span className={styles.accountDivider} data-flip="divider-role" />
      <span className={styles.role} data-flip="role">
        <Picture name="accountant/avatar-entrepreneur" className={styles.roleAvatar} alt={demoUser.firstName} />
        Предприниматель
      </span>
      <span className={styles.accountDivider} data-flip="divider-exit" />
      <span className={styles.accountIcon} data-flip="exit">
        <Icon name="exit" alt="Свернуть" />
      </span>
    </header>
  );
}

function Prompt({ className }: { className?: string }) {
  return (
    <div
      className={className ? `${prompt.ring} ${className}` : prompt.ring}
      data-prompt=""
    >
      <span className={prompt.glow} aria-hidden="true" />
      <Icon name="assistant" />
      <span className={prompt.placeholder}>Спросите что-нибудь</span>
      <Icon name="paperclip" alt="Прикрепить файл" />
    </div>
  );
}

function Notice({ icon, text, action }: DashboardNotice) {
  return (
    <section
      className={styles.notice}
      aria-label="Уведомление ассистента"
      data-notice=""
    >
      <p className={styles.noticeMessage}>
        <Icon name={`notice-${icon}`} className={styles.noticeIcon} />
        <span>{text}</span>
      </p>
      <span className={styles.noticeAction}>{action}</span>
      <Prompt className={prompt.noticeRing} />
    </section>
  );
}

function QuickActions() {
  return (
    <ul className={styles.quickActions} aria-label="Быстрые действия">
      {quickActions.map((label, index) => (
        <li key={index}>{label}</li>
      ))}
      <li>
        <Picture name="dashboard/clover" className={styles.clover} />
        На удачу
      </li>
      <li>
        <Icon
          name="more"
          alt="Ещё действия"
          width={24}
          height={24}
          className={styles.more}
        />
      </li>
    </ul>
  );
}

/**
 * Карточка баннера. `bare` — без картинки и фона: «лицо» карточки (текст и затемнение) для
 * перехода с видео (экран 3), где картинкой служит само видео.
 */
export function OfferCard({ kind, bare = false }: { kind: OfferKind; bare?: boolean }) {
  const offer = offers.find((o) => o.kind === kind)!;
  return (
    <article
      className={`${styles.offer} ${styles[kind]}${bare ? ` ${styles.bare}` : ""}`}
      data-offer={kind}
    >
      {!bare && (
        <div className={styles.offerArt} data-offer-art="">
          <Picture name={kind === "acquiring" ? "dashboard/acquiring-video" : `dashboard/${kind}`} />
        </div>
      )}
      {kind === "acquiring" && <span className={styles.offerShade} aria-hidden="true" />}
      <h2>{offer.title}</h2>
      <p>{offer.copy}</p>
    </article>
  );
}

function Offers() {
  return (
    <section className={styles.offers} aria-label="Предложения">
      {offers.map(({ kind }) => (
        <OfferCard kind={kind} key={kind} />
      ))}
    </section>
  );
}

function Tasks() {
  return (
    <section className={styles.tasks} aria-label="Мои дела">
      <article className={`${styles.task} ${styles.taskStack} ${styles.loan}`}>
        <Icon
          name="loan-light"
          width={180}
          height={212}
          className={styles.loanLight}
        />
        <span className={styles.overdue}>Просрочено</span>
        <p>
          Платёж
          <br />
          по кредиту
        </p>
        <small>
          от 04.12.26
          <br />
          32 000,00 ₽
        </small>
        <div className={styles.taskFooter}>
          Ещё <span className={styles.count}>2</span>
        </div>
      </article>
      <article className={`${styles.task} ${styles.taskStack} ${styles.inbox}`}>
        <ul>
          {taskStates.map((state) => (
            <li key={state}>
              {state}
              <span className={styles.count}>0</span>
            </li>
          ))}
        </ul>
        <div className={styles.taskFooter}>Все дела</div>
      </article>
      <article className={`${styles.task} ${styles.taskStack} ${styles.risk}`}>
        <p>Низкий риск</p>
        <small>
          Действия компании
          <br />
          не нарушают 115-ФЗ
        </small>
        <div className={styles.riskScale} aria-hidden="true">
          {[10, 12, 19, 33, 19, 12, 10, 10, 10, 10, 10, 10, 10].map(
            (height, index) => (
              <i key={index} data-height={height} />
            ),
          )}
        </div>
        <div className={styles.taskFooter}>Подробнее</div>
      </article>
      {onboarding.map(([kind, title]) => (
        <article
          className={`${styles.task} ${styles.onboarding} ${styles[kind]}`}
          key={kind}
        >
          <div className={styles.taskArt}>
            <Picture name={`dashboard/${kind}`} />
          </div>
          <p>{title}</p>
          <div className={styles.taskFooter}>
            +500 <Icon name="task-points" />
          </div>
        </article>
      ))}
      <article
        className={`${styles.task} ${styles.onboarding} ${styles.nextTask}`}
        aria-hidden="true"
      >
        <div className={styles.nextTaskArt} />
        <p>
          Запо<span>СН</span>
        </p>
        <div className={styles.taskFooter} />
      </article>
    </section>
  );
}

function Operations() {
  return (
    <section className={styles.operations} aria-label="Лента операций">
      <h2 className={styles.operationsHeading}>
        Лента операций <Icon name="operations/chevron-right" />
      </h2>
      <div className={styles.operationsToolbar}>
        <div className={styles.operationsPeriod}>
          <span>
            <Icon name="operations/calendar" width={16} height={16} />
            01.12.2026 – 12.12.2026
          </span>
          <span>
            <Icon
              name="operations/clear"
              width={16}
              height={16}
              alt="Очистить период"
            />
          </span>
        </div>
        <div className={styles.operationsSearch}>
          <Icon name="operations/search" width={16} height={16} />
          <span>Контрагент, ИНН, назначение платежа или номер счёта</span>
        </div>
        <span className={styles.operationsFilter}>
          <Icon name="operations/filter" width={16} height={16} alt="Фильтры" />
        </span>
        <span className={styles.operationsDownload}>
          Скачать <Icon name="operations/chevron-down" width={16} height={16} />
        </span>
      </div>
    </section>
  );
}

/**
 * Каркас страниц «Альфа-Бизнес»: меню слева и шапка (те же data-part / data-flip, что у главной).
 * Контент кладут детьми — с data-part="content", чтобы переходы ассистента его подхватили.
 */
export function DashboardChrome({ className, balance, children }: {
  className?: string;
  balance: ExchangeBalance;
  children: ReactNode;
}) {
  return (
    <div className={className ? `${styles.page} ${className}` : styles.page}>
      <EntrepreneurSidebar className={styles.chromeSidebar} balance={balance} />
      <AccountBar />
      {children}
    </div>
  );
}

export function Dashboard({
  className,
  notice = HOME_NOTICE,
}: {
  className?: string;
  notice?: DashboardNotice;
}) {
  return (
    <div className={className ? `${styles.page} ${className}` : styles.page}>
      <Sidebar />
      <AccountBar />
      <main
        className={`${styles.content} ${styles.noticeContent}`}
        data-part="content"
      >
        <Notice {...notice} />
        <QuickActions />
        <Offers />
        <nav className={styles.tabs} aria-label="Разделы сводки">
          <span aria-current="page">Сводка</span>
          <span>Счета на главной</span>
          <span>Обзор отрасли</span>
        </nav>
        <Tasks />
        <Operations />
      </main>
    </div>
  );
}

/** Экран 4: главная «Альфа-Бизнес». Обводка поля ввода крутится сама, за курсором не следит. */
/**
 * Видео (экран 3) уже показало главную под уходящей аркой — экран 4 приходит без повторного
 * появления блоков, растворение слайда поверх такой же картинки незаметно.
 */
let continuesIntro = false;
export const continueFromIntro = () => {
  continuesIntro = true;
};

/** Экран 4: блоки подъезжают по очереди (если пришли не из видео — там это уже случилось) */
export function DashboardScreen() {
  const [play] = useState(() => !continuesIntro);
  useEffect(() => {
    continuesIntro = false;
  }, []);
  return (
    <Entrance play={play}>
      <Dashboard />
    </Entrance>
  );
}

/** Экраны 3–5: над строкой помощника — подсказка про баллы (Figma, экран 4) */
export const HOME_NOTICE: DashboardNotice = {
  icon: "points",
  text: "Куда можно потратить баллы лояльности?",
  action: "Оплатить",
};

export const SALARY_NOTICE: DashboardNotice = {
  icon: "salary",
  text: "Завтра зарплата. На счёте не хватает 380 000,00 ₽, а выплата маркетплейса ожидается в четверг",
  action: "Подробнее",
};

export const INVOICE_NOTICE: DashboardNotice = {
  icon: "invoice",
  text: "Пришёл счёт от «Печатного двора» на 35 000 ₽. Всё подготовил — оплатим?",
  action: "Оплатить",
};
