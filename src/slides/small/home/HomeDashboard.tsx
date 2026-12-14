import { demoCalendar } from "@/lib/demoCalendar";
import { demoUser } from "@/lib/demoUser";
import { AssistantBar } from "@/components/assistant/AssistantBar";
import { type CSSProperties } from "react";
import { Picture } from "@/components/Picture/Picture";
import { CompanyLogo, type CompanyLogoName } from "@/components/CompanyLogo/CompanyLogo";
import { asset } from "@/lib/basePath";
import { BEFORE_EXCHANGE, SALARY_CREDIT, SALARY_TRANSFER, type ExchangeBalance } from "../benefits/exchange";
import s from "./HomeDashboard.module.css";

export type HomeNotice = { text: string; action: string; icon?: "more" | "pay" };

export const HOME_POINTS: HomeNotice = {
  text: "Куда можно потратить баллы лояльности",
  action: "Узнать подробнее",
  icon: "more",
};

export const HOME_SALARY: HomeNotice = {
  text: `Завтра зарплата. На счёте не хватает ${SALARY_TRANSFER}, а выплата маркетплейса ожидается в пятницу`,
  action: "Узнать детали",
  icon: "more",
};

export const HOME_FUNDED: HomeNotice = {
  text: `На счёт поступило ${SALARY_TRANSFER}. На зарплату ${demoCalendar.payday} денег хватает`,
  action: "Посмотреть перевод",
  icon: "more",
};

export const HOME_INVOICE: HomeNotice = {
  text: "Пришёл счёт от «Печатного двора» на 35 000 ₽. Всё подготовил — оплатим?",
  action: "Оплатить",
  icon: "pay",
};

export const HOME_FEED_SCROLL = 730;

type FeedVariant = "lapas" | "rating" | "funded";

/** Меню предпринимателя — единое для всех его экранов (Figma 7050:141298) */
const menu = [
  ["Все сервисы", "services"],
  ["Альфа-Выгодно", "bonuses"],
  ["Новый платёж", "payment"],
  ["Лента операций", "feed"],
  ["Платежи в работе", "progress"],
  ["Ещё", "chevron"],
] as const;

const extras = [
  ["Госзакупки", "procurement"],
  ["Депозиты", "safebox"],
] as const;

const tabs = ["Ваш бизнес", "Сводка", "Мои продукты", "Тарифы", "Моя отрасль"];
const filters = ["Дела в работе", "Настроить банк", "Быстрые действия", "Новый продукт"];

const offers = [
  { kind: "fund", title: "Фонд немалого бизнеса", copy: <>Поддержка бизнеса<br />по всей стране</> },
  { kind: "guarantee", title: "До 300 000 000 ₽", copy: <>Онлайн-гарантия<br />до 10+ лет</> },
  { kind: "acquiring", title: "Снижаем ставку", copy: "По торговому эквайрингу за оборот" },
] as const;

const tasks = [
  ["Изучить условия тарифа", "tariff"],
  ["Защитить бизнес от блокировок", "protection"],
  ["Заполнить СНИЛС", "snils"],
] as const;

function Icon({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- локальный векторный ассет
  return <img src={asset(`/svg/home/${name}.svg`)} alt="" width={size} height={size} draggable={false} className={className} />;
}

export function EntrepreneurSidebar({ className, balance }: { className?: string; balance: ExchangeBalance }) {
  const balances = [
    { icon: "ruble", value: balance.rubles, description: "1 счёт" },
    { icon: "percent", value: "5 000 000 ₽", description: "Кредит для бизнеса" },
  ];
  return (
    <aside className={className ? `${s.sidebar} ${className}` : s.sidebar} data-part="sidebar">
      <div className={s.brand} data-flip="brand" role="img" aria-label="Альфа-Бизнес">
        <span className={s.bankMark}><Icon name="bank-mark" size={24} /></span>
        {/* eslint-disable-next-line @next/next/no-img-element -- локальный векторный ассет */}
        <img src={asset("/svg/home/wordmark.svg")} alt="" width={123} height={16} draggable={false} className={s.wordmark} />
      </div>
      <dl className={s.balances}>
        {balances.map(({ icon, value, description }) => (
          <div className={s.balance} key={icon} data-balance={icon}>
            <span className={s.sidebarTile}><Icon name={icon} /></span>
            <div>
              <dt>{value}</dt>
              <dd>{description}</dd>
            </div>
            <span className={s.balanceAddon}>
              {icon === "ruble" ? <Picture name="home/card-stack" className={s.cardStack} /> : <Icon name="menu-cross" />}
            </span>
          </div>
        ))}
      </dl>
      <nav className={s.sidebarMenu} aria-label="Разделы банка">
        <ul>
          {menu.map(([label, icon]) => (
            <li key={icon} data-menu-icon={icon}>
              <Icon name={`menu-${icon}`} />
              {label}
              {icon === "bonuses" && (
                <span className={s.loyalty}>{balance.points}<Icon name="points" /></span>
              )}
            </li>
          ))}
        </ul>
        <ul className={s.extras}>
          {extras.map(([label, icon]) => (
            <li key={icon} data-menu-icon={icon}>
              <span className={s.dashed}><Icon name={`menu-${icon}`} /></span>
              {label}
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}

function Topbar() {
  return (
    <header className={s.topbar} data-part="topbar" aria-label="Профиль и сообщения">
      <div className={s.profile}>
        <Picture name="home/company" className={s.company} alt="Компания" />
        <Picture name="home/profile-avatar" className={s.profileAvatar} alt={demoUser.firstName} />
      </div>
      <div className={s.topbarDivider} />
      <div className={s.inbox}>
        <Icon name="inbox" />
        <span>1</span>
      </div>
    </header>
  );
}

function Greeting({ notice }: { notice: HomeNotice }) {
  return (
    <section className={s.greeting}>
      <h1><span>—</span>{demoUser.firstName}, дела идут хорошо</h1>
      <div className={s.notice} data-notice="">
        <p>{notice.text}</p>
        <span className={s.noticeAction} data-notice-action="">
          {/* по макету — всегда красная, с искоркой Альфа-Интеллекта */}
          <Icon name="neuro-sign" />
          <span>{notice.action}</span>
        </span>
      </div>
      <ul className={s.filters}>
        {filters.map((label) => <li key={label}>{label}<Icon name="chip-chevron" /></li>)}
        <li className={s.lucky}>На удачу<Picture name="home/lucky-switch" className={s.luckySwitch} /></li>
      </ul>
    </section>
  );
}

/** При мгновенной смене слайда (шаги опроса) переносим сам плеер, чтобы не мигало фото.
 * При плавной смене оба слайда ещё видны, поэтому синхронизируем их по времени. */
function mountFundVideo(slot: HTMLDivElement | null) {
  if (!slot) return;
  const outgoing = slot.closest('[aria-roledescription="карусель"]')
    ?.querySelector<HTMLVideoElement>('[aria-roledescription="слайд"][aria-hidden="true"] [data-offer="fund"] video');
  const reuse = slot.closest('[data-enter="cut"]') && outgoing;
  const video = slot.querySelector("video") ?? reuse ?? document.createElement("video");
  if (!video.src) {
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.disablePictureInPicture = true;
    video.preload = "none";
    video.src = asset("/video/osin.mp4");
    if (outgoing?.currentTime) video.currentTime = outgoing.currentTime;
  }
  if (video.parentElement !== slot) slot.append(video);

  // В ленте баннер за краем экрана — не декодируем его под видеовизиткой.
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  const showVideo = () => slot.setAttribute("data-playing", "");
  const showPhoto = () => slot.removeAttribute("data-playing");
  const update = () => {
    if (video.parentElement !== slot) return;
    if (visible && !reduced.matches) void video.play().catch(showPhoto);
    else {
      video.pause();
      showPhoto();
    }
  };
  if (video.readyState >= video.HAVE_CURRENT_DATA && !reduced.matches) showVideo();
  video.addEventListener("playing", showVideo);
  video.addEventListener("error", showPhoto);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  observer.observe(slot);
  reduced.addEventListener("change", update);
  return () => {
    observer.disconnect();
    reduced.removeEventListener("change", update);
    video.removeEventListener("playing", showVideo);
    video.removeEventListener("error", showPhoto);
    if (video.parentElement === slot) video.pause();
  };
}

function Offers() {
  return (
    <section className={s.offers} aria-label="Предложения">
      {offers.map(({ kind, title, copy }) => (
        <div className={s.offerSlot} data-offer={kind} key={kind}>
          <article className={s.offer}>
            {kind === "fund" && <div ref={mountFundVideo} className={s.fundVideo} aria-hidden="true" />}
            <Picture name={`home/banner-${kind}`} className={s.offerArt} />
            <h2>{title}</h2>
            <p>{copy}</p>
          </article>
        </div>
      ))}
    </section>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <h2 className={s.sectionTitle}>{children}<Icon name="chevron-right" /></h2>;
}

function Onboarding() {
  return (
    <section>
      <SectionTitle>С чего начать</SectionTitle>
      <div className={s.tasks}>
        <article className={`${s.task} ${s.loan}`}>
          <Icon name="loan-light" className={s.loanLight} />
          <span className={`${s.status} ${s.rejected}`}>Просрочено</span>
          <p>Платёж<br />по кредиту</p>
          <small>от 04.12.26<br />32 000,00 ₽</small>
          <div className={s.taskFooter}>Ещё <span className={s.count}>2</span></div>
        </article>
        <article className={`${s.task} ${s.work}`}>
          <ul>
            {["Оплатить", "Подписать", "Отправить", "Доработать"].map((label) => (
              <li key={label}>{label}<span className={s.count}>0</span></li>
            ))}
          </ul>
          <div className={s.taskFooter}>Все дела</div>
        </article>
        <article className={`${s.task} ${s.risk}`}>
          <p>Низкий риск</p>
          <small>Действия компании<br />не нарушают 115-ФЗ</small>
          <div className={s.riskScale} aria-hidden="true">
            {[10, 12, 19, 33, 19, 12, 10, 10, 10, 10, 10, 10, 10].map((height, index) => (
              <i key={index} style={{ height: `${height}rem` }} />
            ))}
          </div>
          <div className={s.taskFooter}>Подробнее</div>
        </article>
        {tasks.map(([label, kind]) => (
          <article className={`${s.task} ${s.onboarding}`} key={kind} data-task={kind}>
            <div className={s.taskArt}>
              {kind === "snils" ? <span className={s.snils}><Icon name="file" size={28} /></span> : <Picture name={`home/task-${kind}`} />}
            </div>
            <p>{label}</p>
            <div className={s.taskFooter}>
              {kind === "snils" ? <Icon name="chevron-right" /> : <>+500 <Icon name="points" /></>}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/** Лента ИП (Figma 7207:145977) */
type Operation = {
  id: string;
  /** ассет логотипа; "bank" — знак Альфа-Банка на тёмной подложке */
  logo: CompanyLogoName | "bank";
  title: string;
  description: string;
  reference: string;
  amount: string;
  rejected?: boolean;
  long?: boolean;
};

const advance: Operation = {
  id: "advance",
  logo: "feed/absolut",
  title: "ООО «Абсолют»",
  description: "Аванс по договору №51/9-12 от 08.12.2026",
  reference: "№63677, Т-Банк, ·· 9909",
  amount: "+240 870,00 ₽",
};

const kostin: Operation = {
  id: "kostin",
  logo: "home/company-operation",
  title: "ИП  «Костин Иван Федорович»",
  description: "Перевод себе в Альфа-Банк",
  reference: "№105, Альфа-Банк, ·· 5370",
  amount: "−1 000,00 ₽",
  rejected: true,
};

const lapas: Operation = {
  id: "lapas",
  logo: "home/lapas-feed-logo",
  title: "ИП Царёва Кристина Дмитриевна",
  description: "Оплата дождевика для собаки по счёту № 142",
  reference: "№105, Альфа-Банк, ·· 5370",
  amount: "−27 500,45 ₽",
};

const courier: Operation = {
  id: "courier",
  logo: "courier",
  title: "ООО «Курьер Сервис»",
  description: "Платёж по счёту №554 от 09.12.2026 за предоставленные услуги по доставке согласно договору №15 НДС 20%",
  reference: "№87896",
  amount: "−10 507,90 ₽",
  long: true,
};

const deposit: Operation = {
  id: "deposit",
  logo: "feed/moulin",
  title: "ООО «Моулин Роз»",
  description: "Аванс по договору №51/9-12 от 09.12.2026",
  reference: "№1015, ПСБ, ·· 9909",
  amount: "−52 990,00 ₽",
};

const transfer: Operation = {
  id: "transfer",
  logo: "bank",
  title: "ООО «Умные и свободные»",
  description: "Перевод собственных средств",
  reference: "Альфа-Банк, ·· 9090",
  amount: `+${SALARY_CREDIT}`,
};

const feedRows: Record<FeedVariant, readonly Operation[]> = {
  funded: [transfer, lapas, courier],
  lapas: [advance, lapas, courier],
  rating: [advance, kostin, courier],
};

function OperationRow({ row }: { row: Operation }) {
  return (
    <li
      className={s.operation}
      data-row={row.id}
      data-long={row.long || undefined}
      data-positive={row.amount.startsWith("+") || undefined}
    >
      <span className={s.checkbox} aria-hidden="true" />
      <div
        className={s.operationLogo}
        data-bank={row.logo === "bank" || undefined}
        data-lapas={row.id === "lapas" ? "logo" : undefined}
      >
        {row.logo === "bank" ? <Icon name="bank-mark" size={26} /> : <CompanyLogo name={row.logo} className={s.operationMark} />}
        {row.id === "lapas" && <Icon name="lapas-ring" size={60} className={s.lapasRing} />}
      </div>
      <div className={s.operationDetails}>
        <strong>{row.title}</strong>
        <p>{row.description}</p>
        <small>{row.reference}</small>
      </div>
      <strong className={s.amount}>{row.amount}</strong>
      <span className={`${s.status} ${s.operationStatus}${row.rejected ? ` ${s.rejected}` : ""}`}>
        {row.rejected ? "отклонён" : "исполнен"}
      </span>
      <Icon name="dots" size={24} className={s.rowDots} />
    </li>
  );
}

function Operations({ feed }: { feed: FeedVariant }) {
  const groups = [
    { date: demoCalendar.today, rows: feedRows[feed] },
    { date: demoCalendar.yesterday, rows: [deposit] },
  ];

  return (
    <section className={s.operations} data-feed={feed}>
      <SectionTitle>Лента операций</SectionTitle>
      <div className={s.feedToolbar}>
        <span className={s.period}>Период: <strong>1 декабря — {demoCalendar.today}</strong><Icon name="chevron-down" size={16} /></span>
        <span className={s.allFilters}>Все фильтры</span>
        <span className={s.search}><Icon name="search" size={16} />Контрагент, ИНН</span>
      </div>
      <div className={s.feedTable}>
        {groups.map(({ date, rows }) => (
          <div className={s.operationGroup} key={date}>
            <h3>{date}</h3>
            <ul>{rows.map((row) => <OperationRow key={row.id} row={row} />)}</ul>
          </div>
        ))}
        <p className={s.moreOperations}>Ещё операции</p>
      </div>
    </section>
  );
}

/** Содержимое карточки компании LAPA'S (Figma 6853:218694) */
function LapasContent() {
  return (
    <>
      <div className={s.lapasPhoto}>
        <Picture name="home/lapas-photo" className={s.lapasPortrait} alt="Кристина Царёва с собакой" />
        {/* ролик поверх фото: сам играет по кругу, без звука; пока грузится — видно фото */}
        <video
          className={s.lapasVideo}
          src={asset("/video/lapas.mp4")}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden="true"
        />
        <div className={s.lapasAward}>
          <Picture name="home/lapas-laurel" className={s.lapasLaurel} />
          <div>
            Победитель
            <small>фонда немалого бизнеса</small>
          </div>
          <Picture name="home/lapas-laurel" className={`${s.lapasLaurel} ${s.lapasLaurelRight}`} />
        </div>
      </div>
      <div className={s.lapasCopy}>
        <h2><Picture name="home/lapas-logo" className={s.lapasLogo} />LAPA’S</h2>
        <p>Создаём удобную повседневную одежду для собак небольших пород. Шьём локально и выпускаем сезонные коллекции небольшими тиражами.</p>
        <div className={s.lapasCategory} data-lapas="category">
          <span className={s.lapasCategoryBadge}><Icon name="trophy" size={12} />#1</span>
          <span>товары для животных</span>
        </div>
      </div>
    </>
  );
}

function LapasOverlay() {
  return (
    <aside className={s.lapasOverlay} data-overlay="lapas">
      <LapasContent />
    </aside>
  );
}

const rating = [
  { place: 1, title: lapas.title, score: "92.4", logo: "lapas-logo" },
  { place: 2, title: "ООО «Стая»", score: "91.7", logo: "rating-staya" },
  { place: 3, title: "ООО «ТЕМП»", score: "90.8", logo: "rating-temp" },
  { place: 4, title: "ООО «Стрелка»", score: "87.9", logo: "rating-strelka" },
  { place: 5, title: "ООО «Гравити Шлейки»", score: "82.7", logo: "rating-gravity" },
] as const;

/** Лидерборд категории (Figma 6938:115717) */
function RatingContent() {
  return (
    <>
      <h2>Москва <span>· Товары для животных</span></h2>
      <ol>
        {rating.map(({ place, title, score, logo }) => (
          <li key={place} data-rating={place === 1 ? "tsareva" : undefined}>
            <span className={s.rank} data-place={place}>
              {place <= 3 && <Icon name="trophy" size={12} />}
              {place}
            </span>
            <Picture name={`home/${logo}`} className={s.ratingLogo} />
            <div>
              <p>{title}</p>
              {place === 1 && <small>Вы в&nbsp;<span>топ-14%</span> магазинов для животных в Москве</small>}
            </div>
            <span className={s.score}>{score}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

/**
 * Карточка LAPA'S перетекает в лидерборд (кадр 6853:217002): одна плашка меняет место, размер
 * и скругление, карточка гаснет, рейтинг проявляется, строки — лесенкой. `open` — конечное состояние.
 */
function RatingMorph({ open }: { open: boolean }) {
  return (
    <aside className={s.morph} data-open={open || undefined}>
      <div className={s.morphClip}>
        <div className={s.morphLapas} aria-hidden={open || undefined}>
          <LapasContent />
        </div>
        <div className={`${s.morphRating} ${s.rating}`} aria-hidden={!open || undefined}>
          <RatingContent />
        </div>
      </div>
    </aside>
  );
}

export function HomeDashboard({
  className,
  balance = BEFORE_EXCHANGE,
  notice = HOME_POINTS,
  scrollY = 0,
  feed = "lapas",
  overlay,
}: {
  className?: string;
  balance?: ExchangeBalance;
  notice?: HomeNotice;
  /** Сдвиг прокручиваемого контента в пикселях Figma. */
  scrollY?: number;
  feed?: FeedVariant;
  /** lapas — карточка компании; rating — она же, перетекающая в лидерборд; rated — лидерборд */
  overlay?: "lapas" | "rating" | "rated";
}) {
  return (
    <div className={className ? `${s.page} ${className}` : s.page} style={{ "--home-scroll": `${scrollY}rem` } as CSSProperties}>
      <div className={s.viewport}>
        {/* свечение под вкладками уезжает вместе с контентом при прокрутке */}
        <div className={s.glow} aria-hidden="true" data-scroll-with="" />
        <EntrepreneurSidebar balance={balance} />
        <Topbar />
        <main className={s.content} data-part="content">
          <nav className={s.tabs} aria-label="Ваш бизнес">
            {tabs.map((tab, index) => <span key={tab} aria-current={index === 0 ? "page" : undefined}>{tab}</span>)}
          </nav>
          <Greeting notice={notice} />
          <Offers />
          <div className={s.lower}>
            <Onboarding />
            <Operations feed={feed} />
          </div>
        </main>
        {overlay === "lapas" && <LapasOverlay />}
        {(overlay === "rating" || overlay === "rated") && <RatingMorph open={overlay === "rated"} />}
      </div>
      <AssistantBar />
    </div>
  );
}
