import { createElement, type ComponentType } from "react";
import { FEEDBACK_CHAT, FEEDBACK_STAR } from "@/components/FeedbackCard/FeedbackCard";
import type { AssetName } from "@/components/Picture/Picture";
import manifest from "@/lib/assets-manifest.json";
import { LoginFaceId, LoginIntro } from "@/slides/small/login/LoginScreens";
import { IntroScene } from "@/slides/small/onboarding/IntroScene";
import { IntroVideo } from "@/slides/small/onboarding/IntroVideo";
import { AccountantScreen, AccountantScroll, AccountantZoom } from "@/slides/small/accountant/AccountantScreens";
import { FeedLapas, FeedRating } from "@/slides/small/home/HomeScreens";
import { HomeDashboard } from "@/slides/small/home/HomeDashboard";
import { PointsScreen } from "@/slides/small/assistant/PointsScreen";
import { TRANSFER_TAP } from "@/slides/small/assistant/PointsReminder";
import { BenefitsScreen, RublesDone, RublesForm } from "@/slides/small/benefits/BenefitsScreen";
import { SalaryChat, SalaryDone, SalarySteps, SalaryTransfer } from "@/slides/small/assistant/BusinessScreens";
import { FeedbackComment, FeedbackRate, FeedbackSent } from "@/slides/small/feedback/FeedbackScreens";
import { KsbIntroScene } from "@/slides/large/onboarding/KsbIntroScene";
import { BossScreen, BossScroll, BossZoom } from "@/slides/large/boss/BossScreens";
import { ExpertDashboard } from "@/slides/large/expert/ExpertDashboard";
import { AccountsChat, ExpertDeposit, ReminderReady, ReminderSetup } from "@/slides/large/expert/ExpertScreens";
import { MultibankByBank, MultibankConnected, MultibankDialog } from "@/slides/large/expert/Multibank";
import {
  BalancesChat,
  BalancesPrompt,
  BalancesComment,
  BalancesFeedback,
  BalancesHelp,
  DepositChat,
  DepositReady,
  DepositSteps,
  StatementAsk,
  StatementFormat,
  StatementReady,
} from "@/slides/large/expert/Balances";

/**
 * Сценарии демо. Слайд — либо картинка-заглушка (`image`), либо живая вёрстка (`component`).
 * Компонент рисует страницу 1600×900 (кадр из Figma) — в экран ноутбука её вписывает <PageFrame>.
 */

export type ScenarioId = "small" | "large";

export type SlideProps = {
  /** Слайд на экране (не уходящий при смене). Анимации запускаем, когда стал true. */
  active: boolean;
  /** Слайд досмотрен (например, кончилось видео) — плеер переходит к следующему */
  onDone: () => void;
};

export type Slide = {
  id: string;
  /** Подсценарий — белая подпись над группой экранов в Figma */
  chapter?: string;
  alt: string;
  /** Картинка-заглушка из public/assets — для слайда без `component` */
  image?: AssetName;
  component?: ComponentType<SlideProps>;
  /** Одна дорожка от нажатия «Войти по биометрии» до завершения настройки. */
  introMusic?: "biometrics" | "scene";
  /**
   * Куда «нажать» перед переходом дальше (CSS-селектор внутри слайда): имитация касания,
   * см. components/TapCue. В макете — розовый круг (Ellipse 28250) на кадре.
   */
  tap?: string;
  /** Картинки живой вёрстки — подгружаем заранее, пока смотрят предыдущий слайд */
  preload?: AssetName[];
  /** Чьими глазами смотрим экран — карточка справа от ноутбука в десктопном плеере */
  persona?: Persona;
  /**
   * Как слайд приходит: по умолчанию проявляется поверх уходящего; "cut" — сразу,
   * а уходящий ещё секунду лежит снизу (слайд сам анимирует переход, напр. общим элементом).
   */
  enter?: "cut";
  /** Сколько мс оставить на уход слайда перед проявлением следующего при движении вперёд. */
  exitMs?: number;
  /** Первый показ страницы — со скелетной загрузкой (components/Skeleton) */
  skeleton?: true;
  /**
   * Слайд проигрывается сам: когда все его анимации закончились, через `auto` мс плеер сам
   * жмёт «Далее» (с касанием по `tap`, если он задан). Ведущий до этого «Далее» нажать не может.
   */
  auto?: number;
  /**
   * То же, что `auto`, но отсчёт — от открытия слайда, а не от конца его анимаций: через `autoAt` мс
   * после появления плеер сам жмёт «Далее» (если анимации идут дольше — сразу после них)
   */
  autoAt?: number;
  /** Курсор с прошлого клика не висит на экране, пока ждёт `auto`: гаснет и проявляется перед подлётом */
  hideCursor?: boolean;
  /** Реплика курсора перед кликом по `tap`: без неё видна только стрелка */
  say?: string;
  /**
   * Ключ слайда для записанных путей курсора (TapCue/cursorRecord): сценарий/глава/номер в главе —
   * не сбивается, когда в другие главы добавляют экраны
   */
  cue?: string;
};

export type Persona = {
  title: string;
  lines: string[];
  photo: "entrepreneur" | "accountant" | "boss" | "expert";
};

/**
 * Следующий слайд сам продолжит кликать (auto + tap) — курсор после клика не прячем,
 * он остаётся на экране и едет к следующей цели.
 */
export const keepsCursor = (slides: Slide[], index: number) => {
  const next = slides[index + 1];
  return (next?.auto ?? next?.autoAt) !== undefined && !!next?.tap;
};

/** Что подгрузить заранее для слайда */
export const slideAssets = (slide: Slide): AssetName[] =>
  slide.component ? (slide.preload ?? []) : slide.image ? [slide.image] : [];

export type Scenario = {
  id: ScenarioId;
  title: string;
  slides: Slide[];
};


/** Все картинки из папок assets-src/<папка> — для предзагрузки живых слайдов */
const assetsIn = (...folders: string[]): AssetName[] =>
  (Object.keys(manifest) as AssetName[]).filter((name) =>
    folders.some((folder) => name.startsWith(`${folder}/`)),
  );

const LOGIN = assetsIn("login");
const ACCOUNTANT = assetsIn("accountant", "feed");
const HOME = assetsIn("home", "feed");
// в шапке ассистента — портрет «Предпринимателя» из папки бухгалтера
const ASSISTANT: AssetName[] = [...assetsIn("assistant"), "accountant/avatar-entrepreneur"];
const BENEFITS = assetsIn("benefits", "dashboard");
const FEEDBACK = [...HOME, ...assetsIn("feedback")];
const KSB_ONBOARDING = assetsIn("onboarding-ksb").filter((key) =>
  !["onboarding-ksb/planet", "onboarding-ksb/assistant-glass", "onboarding-ksb/glass-orb"].includes(key),
);
const BOSS = assetsIn("ksb-boss");
const EXPERT: AssetName[] = [
  ...assetsIn("ksb-expert").filter((key) => !["ksb-expert/company-marks", "ksb-expert/summary-orb"].includes(key)),
  "ksb-boss/companies",
];

type Live = Pick<Slide, "component" | "introMusic" | "preload" | "tap" | "persona" | "enter" | "exitMs" | "skeleton" | "auto" | "autoAt" | "say" | "hideCursor">;

/** Персоны плеера (Figma 6779:198904 «Роль»). В сценарии задаём на первом слайде отрезка — дальше она наследуется */
const PERSONAS = {
  entrepreneur: { title: "Предприниматель", lines: ["Упрощённый интерфейс", "для быстрого доступа", "к операциям"], photo: "entrepreneur" },
  accountant: { title: "Бухгалтер", lines: ["Продвинутый интерфейс", "для работы с документами", "и платежами"], photo: "accountant" },
  boss: { title: "Альфа-Босс", lines: ["Делегируйте задачи,", "следите за финансами", "и решайте вопросы в чате"], photo: "boss" },
  expert: { title: "Финансовый эксперт", lines: ["Ведите операционный учёт,", "готовьте документы", "и отправляйте платежи"], photo: "expert" },
} satisfies Record<Persona["photo"], Persona>;

/** Статичный экран без анимаций (пропсы слайда ему не нужны) */
const still = (Page: ComponentType<{ className?: string }>): ComponentType<SlideProps> => {
  const Still = () => createElement(Page);
  Still.displayName = Page.name;
  return Still;
};
type Chapter = [title: string, slides: Live[]];

/** Общее начало обоих сценариев: Альфа ID → Face ID */
const START: Live[] = [
  { component: LoginIntro, preload: LOGIN, tap: "[data-login-action]" },
  { component: LoginFaceId, preload: LOGIN, introMusic: "biometrics" },
];

// false возвращает вводный ролик.
const INTRO_AS_LAYOUT = true;

/**
 * Figma 6884:677413 «Сценарии», верхняя дорожка «ММБ»: вход и настройка главной,
 * затем подсценарии — подписи над группами экранов в макете.
 */
const SMALL: Chapter[] = [
  [
    "Вход",
    [
      { ...START[0], persona: PERSONAS.entrepreneur },
      START[1],
      {
        component: INTRO_AS_LAYOUT ? IntroScene : IntroVideo,
        introMusic: INTRO_AS_LAYOUT ? "scene" : undefined,
        preload: INTRO_AS_LAYOUT ? [...ACCOUNTANT, ...assetsIn("onboarding")] : ACCOUNTANT,
        persona: PERSONAS.accountant,
      },
      { component: AccountantScreen, preload: ACCOUNTANT, skeleton: true },
      { component: AccountantScroll, preload: ACCOUNTANT },
      // курсор жмёт «Бухгалтер», затем «Предприниматель» в «Вид главной» — слайд сам переходит к дашборду
      { component: AccountantZoom, preload: [...ACCOUNTANT, ...HOME] },
    ],
  ],
  [
    "Как менять баллы на рубли",
    [
      // после выбора «Предприниматель» сразу дашборд — без ролика смены персоны
      { component: still(HomeDashboard), preload: HOME, skeleton: true, tap: "[data-notice-action]", persona: PERSONAS.entrepreneur },
      { component: PointsScreen, preload: [...HOME, ...ASSISTANT], tap: '[data-link="benefits"]' },
      {
        component: BenefitsScreen,
        preload: [...ASSISTANT, ...BENEFITS],
        tap: '[data-benefits="get-rubles"]',
        say: "Меняем баллы!",
        // через 4 с после открытия «Альфа-Выгодно» курсор сам жмёт «Получить рубли» (успеть прочитать)
        autoAt: 4000,
      },
      // На экране успеха конфетти проигрывается в пределах паузы до клика «На Главную».
      { component: RublesForm, preload: BENEFITS, tap: '[data-rubles="submit"]', auto: 2800 },
      { component: RublesDone, preload: BENEFITS, tap: '[data-rubles="all"]', autoAt: 2400, exitMs: 760 },
    ],
  ],
  [
    "Оставить отзыв",
    [
      { component: FeedbackRate, preload: FEEDBACK, tap: FEEDBACK_STAR, say: "Честно-честно?" },
      // звёзды загораются, карточка растёт, комментарий набирается — курсор жмёт «Отправить»
      { component: FeedbackComment, preload: FEEDBACK, enter: "cut", tap: "[data-fb-send]", auto: 700 },
      // Прямое нажатие или «Далее» с кликом курсора по «Настроить напоминание».
      { component: FeedbackSent, preload: [...FEEDBACK, ...ASSISTANT], enter: "cut", tap: FEEDBACK_CHAT },
    ],
  ],
  [
    "Предложение о ЗП",
    [
      // Первое «Далее» после напоминания запускает обсуждение зарплаты, второе выбирает перевод.
      { component: SalaryChat, preload: [...HOME, ...ASSISTANT], tap: TRANSFER_TAP },
      // вопрос уходит в ленту, поле вырастает в форму
      { component: SalaryTransfer, preload: ASSISTANT, enter: "cut", auto: 0 },
      // Банк, счёт и сумма выбираются автоматически.
      { component: SalarySteps, preload: ASSISTANT, enter: "cut", auto: 0 },
      // Курсор нажимает «Отправить» внутри экрана. Ответ остаётся до нажатия «Далее».
      { component: SalaryDone, preload: ASSISTANT, enter: "cut" },
    ],
  ],
  [
    "Фантех в ленте",
    [
      { component: FeedLapas, preload: [...HOME, ...ASSISTANT], tap: '[data-lapas="category"]' },
      { component: FeedRating, preload: HOME },
    ],
  ],
];

/** Нижняя дорожка «КСБ» (подсценарий «Оформление овердрафта» в макете — черновик, не берём) */
const LARGE: Chapter[] = [
  [
    "Вход",
    [
      { ...START[0], persona: PERSONAS.boss },
      START[1],
      { component: KsbIntroScene, preload: KSB_ONBOARDING, persona: PERSONAS.boss, introMusic: "scene" },
      { component: BossScreen, preload: BOSS, skeleton: true },
      { component: BossScroll, preload: BOSS },
      // как у МСБ: курсор жмёт «Альфа-Босс», затем «Финансовый эксперт» — слайд сам переходит к дашборду
      { component: BossZoom, preload: [...BOSS, ...EXPERT] },
    ],
  ],
  [
    "Мультибанк",
    [
      // после выбора «Финансовый эксперт» сразу дашборд — без ролика смены персоны
      { component: still(ExpertDashboard), preload: EXPERT, skeleton: true, tap: "[data-bank-tab]", say: "А если все банки сразу?", persona: PERSONAS.expert },
      // пока открывается окно мультибанка, курсора нет — проявляется перед «Подключить банки»
      { component: MultibankDialog, preload: EXPERT, enter: "cut", tap: "[data-bank-connect]", auto: 1200, say: "Подключаем!", hideCursor: true },
      { component: MultibankConnected, preload: EXPERT, enter: "cut", tap: "[data-bank-tab]", say: "Всё в одном месте 🙌" },
      { component: MultibankByBank, preload: EXPERT, enter: "cut" },
      { component: BalancesPrompt, preload: EXPERT, enter: "cut", auto: 0 },
    ],
  ],
  [
    "Узнать сколько денег на счетах",
    [
      // с дашборда «По банкам» открывается Альфа-Интеллект: вопрос и таблица остатков
      { component: BalancesChat, preload: [...EXPERT, ...ASSISTANT], tap: '[data-suggestion="0"]' },
      // подсказка «Скачать выписку…»: поле ввода вырастает в форму, курсор выбирает PDF и жмёт «Сформировать»
      { component: StatementAsk, preload: [...EXPERT, ...ASSISTANT], enter: "cut", tap: '[data-format="PDF"]', auto: 0, hideCursor: true },
      { component: StatementFormat, preload: [...EXPERT, ...ASSISTANT], enter: "cut", tap: "[data-statement-submit]", auto: 700 },
      // после ответа о выписке ждём «Далее», чтобы закрыть чат
      { component: StatementReady, preload: [...EXPERT, ...ASSISTANT], enter: "cut" },
      // чат закрылся — из шарика выезжает опрос, затем комментарий и «Отправить»
      { component: BalancesFeedback, preload: EXPERT, enter: "cut", tap: FEEDBACK_STAR },
      { component: BalancesComment, preload: EXPERT, enter: "cut", tap: "[data-fb-send]", auto: 700 },
      // «Отправить»: отзыв уходит в шарик, из него — «Альфа-Интеллект готов помочь»; курсор жмёт «Перейти в чат»
      { component: BalancesHelp, preload: [...EXPERT, ...ASSISTANT], enter: "cut", tap: FEEDBACK_CHAT },
      // В чате про депозит форма из трёх шагов заполняется сама.
      { component: DepositChat, preload: [...EXPERT, ...ASSISTANT], enter: "cut", auto: 0 },
      { component: DepositSteps, preload: [...EXPERT, ...ASSISTANT], enter: "cut" },
      // Курсор нажимает «Сформировать выписку». Файл остаётся в чате до нажатия «Далее».
      { component: DepositReady, preload: [...EXPERT, ...ASSISTANT], enter: "cut" },
    ],
  ],
  [
    "Прогноз",
    [
      { component: ExpertDeposit, preload: [...EXPERT, ...ASSISTANT], enter: "cut", tap: "[data-summary]" },
      { component: AccountsChat, preload: [...EXPERT, ...ASSISTANT], enter: "cut", tap: '[data-suggestion="0"]' },
      // Напоминание о платеже: три шага автоматически, курсор подтверждает создание.
      { component: ReminderSetup, preload: [...EXPERT, ...ASSISTANT], enter: "cut", auto: 250, tap: "[data-wizard-next]", hideCursor: true },
      { component: ReminderReady, preload: [...EXPERT, ...ASSISTANT], enter: "cut" },
    ],
  ],
];

const build = (prefix: ScenarioId, chapters: Chapter[]): Slide[] => {
  let persona: Persona | undefined;
  return chapters
    .flatMap(([chapter, slides]) => slides.map((live, n) => ({ chapter, live, n })))
    .map(({ chapter, live, n }, i) => {
      persona = live.persona ?? persona;
      return {
        id: `${prefix}-${String(i + 1).padStart(2, "0")}`,
        chapter,
        alt: `${chapter}, экран ${i + 1}`,
        cue: `${prefix}/${chapter}/${n + 1}`,
        ...live,
        persona,
      };
    });
};

export const scenarios: Record<ScenarioId, Scenario> = {
  small: { id: "small", title: "Малый бизнес", slides: build("small", SMALL) },
  large: { id: "large", title: "Крупный бизнес", slides: build("large", LARGE) },
};
