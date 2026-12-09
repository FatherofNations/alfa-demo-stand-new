import { createElement, type ComponentType } from "react";
import type { AssetName } from "@/components/Picture/Picture";
import manifest from "@/lib/assets-manifest.json";
import { LoginFaceId, LoginIntro } from "@/slides/small/login/LoginScreens";
import { MmbHello, MmbPersona, MmbSetup } from "@/slides/small/onboarding/Onboarding";
import { AccountantScreen, AccountantScroll, AccountantZoom } from "@/slides/small/accountant/AccountantScreens";
import { FeedLapas, FeedRating, FeedResult, HomeScreen } from "@/slides/small/home/HomeScreens";
import { PointsScreen } from "@/slides/small/assistant/PointsScreen";
import { BenefitsScreen, RublesDone, RublesForm } from "@/slides/small/benefits/BenefitsScreen";
import {
  InvoiceChat,
  InvoiceCheck,
  InvoiceNotice,
  InvoicePaid,
  SalaryChat,
  SalaryDone,
  SalaryNotice,
  SalaryTransfer,
} from "@/slides/small/assistant/BusinessScreens";
import {
  FeedbackDetails,
  FeedbackRate,
  FeedbackReply,
  FeedbackTyping,
} from "@/slides/small/feedback/FeedbackScreens";
import { KsbOrb, KsbPersona, KsbWelcome } from "@/slides/large/onboarding/Onboarding";
import { BossScreen, BossScroll, BossZoom } from "@/slides/large/boss/BossScreens";
import { AccountsChat, ExpertSalary, ExpertScreen, RiskChat } from "@/slides/large/expert/ExpertScreens";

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
  /**
   * Куда «нажать» перед переходом дальше (CSS-селектор внутри слайда): имитация касания,
   * см. components/TapCue. В макете — розовый круг (Ellipse 28250) на кадре.
   */
  tap?: string;
  /** Картинки живой вёрстки — подгружаем заранее, пока смотрят предыдущий слайд */
  preload?: AssetName[];
  /** Чьими глазами смотрим экран — карточка справа от ноутбука в десктопном плеере */
  persona?: Persona;
};

export type Persona = {
  title: string;
  lines: string[];
  photo: "mmb" | "ksb";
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
const ONBOARDING = assetsIn("onboarding");
const ACCOUNTANT = assetsIn("accountant");
const HOME = assetsIn("home");
const ASSISTANT = assetsIn("assistant");
const BENEFITS = assetsIn("benefits", "dashboard");
const FEEDBACK = [...HOME, ...assetsIn("feedback")];
const KSB_ONBOARDING = assetsIn("onboarding-ksb");
const BOSS = assetsIn("ksb-boss");
const EXPERT = assetsIn("ksb-expert");

type Live = Pick<Slide, "component" | "preload" | "tap" | "persona">;

/** Персоны плеера (Figma 6779:198904 «Роль»). В сценарии задаём на первом слайде отрезка — дальше она наследуется */
const PERSONAS = {
  entrepreneur: { title: "Предприниматель", lines: ["Упрощённый интерфейс", "для быстрого доступа", "к операциям"], photo: "mmb" },
  accountant: { title: "Бухгалтер", lines: ["Продвинутый интерфейс", "для работы с документами", "и платежами"], photo: "mmb" },
  boss: { title: "Альфа-Босс", lines: ["Делегируйте задачи,", "следите за финансами", "и решайте вопросы в чате"], photo: "ksb" },
  expert: { title: "Финансовый эксперт", lines: ["Ведите операционный учёт,", "готовьте документы", "и отправляйте платежи"], photo: "ksb" },
} satisfies Record<string, Persona>;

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
  { component: LoginFaceId, preload: LOGIN },
];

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
      { component: still(MmbHello), preload: ONBOARDING },
      { component: still(MmbPersona), preload: ONBOARDING, tap: '[data-persona="accountant"]' },
      { component: still(MmbSetup), preload: [...ONBOARDING, ...ACCOUNTANT], persona: PERSONAS.accountant },
      { component: AccountantScreen, preload: ACCOUNTANT },
      { component: AccountantScroll, preload: ACCOUNTANT },
      { component: AccountantZoom, preload: [...ACCOUNTANT, ...HOME] },
    ],
  ],
  [
    "Как менять баллы на рубли",
    [
      { component: HomeScreen, preload: HOME, tap: "[data-notice-action]", persona: PERSONAS.entrepreneur },
      { component: PointsScreen, preload: [...HOME, ...ASSISTANT], tap: '[data-link="benefits"]' },
      {
        component: BenefitsScreen,
        preload: [...ASSISTANT, ...BENEFITS],
        tap: '[data-benefits="get-rubles"]',
      },
      { component: RublesForm, preload: BENEFITS, tap: '[data-rubles="submit"]' },
      { component: RublesDone, preload: BENEFITS, tap: '[data-rubles="all"]' },
    ],
  ],
  [
    "Оставить отзыв",
    [
      { component: FeedbackRate, preload: FEEDBACK },
      { component: FeedbackDetails, preload: FEEDBACK },
      { component: FeedbackTyping, preload: FEEDBACK, tap: '[data-fb="submit"]' },
      { component: FeedbackReply, preload: FEEDBACK },
    ],
  ],
  [
    "Предложение о ЗП",
    [
      { component: SalaryNotice, preload: HOME, tap: "[data-notice-action]" },
      { component: SalaryChat, preload: [...HOME, ...ASSISTANT], tap: '[data-suggestion="0"]' },
    ],
  ],
  [
    "Пополнить счёт",
    [
      { component: SalaryTransfer, preload: ASSISTANT },
      { component: SalaryDone, preload: ASSISTANT },
    ],
  ],
  [
    "Оплатить счёт",
    [
      { component: InvoiceNotice, preload: [...HOME, ...ASSISTANT], tap: "[data-notice-action]" },
      { component: InvoiceChat, preload: [...HOME, ...ASSISTANT] },
      { component: InvoiceCheck, preload: ASSISTANT },
      { component: InvoicePaid, preload: ASSISTANT },
    ],
  ],
  [
    "Фантех в ленте",
    [
      { component: FeedLapas, preload: [...HOME, ...ASSISTANT], tap: '[data-lapas="category"]' },
      { component: FeedRating, preload: HOME },
      { component: FeedResult, preload: HOME },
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
      { component: still(KsbOrb), preload: KSB_ONBOARDING },
      { component: still(KsbWelcome), preload: KSB_ONBOARDING },
      { component: still(KsbPersona), preload: KSB_ONBOARDING, tap: '[data-persona="boss"]' },
      { component: BossScreen, preload: BOSS },
      { component: BossScroll, preload: BOSS },
      { component: BossZoom, preload: BOSS, tap: '[data-mode="expert"]' },
    ],
  ],
  [
    "Узнать сколько денег на счетах",
    [
      { component: ExpertScreen, preload: EXPERT, tap: '[data-part="assistant-bar"]', persona: PERSONAS.expert },
      { component: AccountsChat, preload: [...EXPERT, ...ASSISTANT] },
    ],
  ],
  [
    "Увидеть риск по зарплатному счёту",
    [
      { component: ExpertSalary, preload: [...EXPERT, ...ASSISTANT], tap: "[data-summary]" },
      { component: RiskChat, preload: [...EXPERT, ...ASSISTANT] },
    ],
  ],
];

const build = (prefix: ScenarioId, chapters: Chapter[]): Slide[] => {
  let persona: Persona | undefined;
  return chapters
    .flatMap(([chapter, slides]) => slides.map((live) => ({ chapter, live })))
    .map(({ chapter, live }, i) => {
      persona = live.persona ?? persona;
      return {
        id: `${prefix}-${String(i + 1).padStart(2, "0")}`,
        chapter,
        alt: `${chapter}, экран ${i + 1}`,
        ...live,
        persona,
      };
    });
};

export const scenarios: Record<ScenarioId, Scenario> = {
  small: { id: "small", title: "Малый бизнес", slides: build("small", SMALL) },
  large: { id: "large", title: "Крупный бизнес", slides: build("large", LARGE) },
};
