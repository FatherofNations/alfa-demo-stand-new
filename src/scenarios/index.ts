import { createElement, type ComponentType } from "react";
import type { AssetName } from "@/components/Picture/Picture";
import manifest from "@/lib/assets-manifest.json";
import { LoginFaceId, LoginIntro } from "@/slides/small/login/LoginScreens";
import { IntroScene } from "@/slides/small/onboarding/IntroScene";
import { IntroVideo } from "@/slides/small/onboarding/IntroVideo";
import { PersonaSwitchVideo } from "@/slides/small/persona/PersonaSwitchVideo";
import { AccountantScreen, AccountantScroll, AccountantZoom } from "@/slides/small/accountant/AccountantScreens";
import { FeedLapas, FeedRating } from "@/slides/small/home/HomeScreens";
import { HomeDashboard } from "@/slides/small/home/HomeDashboard";
import { PointsScreen } from "@/slides/small/assistant/PointsScreen";
import { BenefitsScreen, RublesDone, RublesForm } from "@/slides/small/benefits/BenefitsScreen";
import { SalaryChat, SalaryNotice } from "@/slides/small/assistant/BusinessScreens";
import { FeedbackRate, FeedbackStars, FeedbackThanks } from "@/slides/small/feedback/FeedbackScreens";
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
  /**
   * Как слайд приходит: по умолчанию проявляется поверх уходящего; "cut" — сразу,
   * а уходящий ещё секунду лежит снизу (слайд сам анимирует переход, напр. общим элементом).
   */
  enter?: "cut";
  /** Первый показ страницы — со скелетной загрузкой (components/Skeleton) */
  skeleton?: true;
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
const ACCOUNTANT = assetsIn("accountant");
const HOME = assetsIn("home");
// в шапке ассистента — портрет «Предпринимателя» из папки бухгалтера
const ASSISTANT: AssetName[] = [...assetsIn("assistant"), "accountant/avatar-entrepreneur"];
const BENEFITS = assetsIn("benefits", "dashboard");
const FEEDBACK = [...HOME, ...assetsIn("feedback")];
const KSB_ONBOARDING = assetsIn("onboarding-ksb");
const BOSS = assetsIn("ksb-boss");
const EXPERT = assetsIn("ksb-expert");

type Live = Pick<Slide, "component" | "preload" | "tap" | "persona" | "enter" | "skeleton">;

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
        preload: INTRO_AS_LAYOUT ? [...ACCOUNTANT, ...assetsIn("onboarding")] : ACCOUNTANT,
        persona: PERSONAS.accountant,
      },
      { component: AccountantScreen, preload: ACCOUNTANT, skeleton: true },
      { component: AccountantScroll, preload: ACCOUNTANT },
      // розовый круг выбирает «Предприниматель» в «Вид главной» — дальше дашборд предпринимателя
      { component: AccountantZoom, preload: [...ACCOUNTANT, ...HOME], tap: '[data-role="Предприниматель"]' },
      // смена персоны: аватарка «Предприниматель» раскрывается в ролик, ролик сворачивается в аватар дашборда
      { component: PersonaSwitchVideo, preload: [...HOME, "persona/switch-first"], enter: "cut" },
    ],
  ],
  [
    "Как менять баллы на рубли",
    [
      // дашборд уже собран под роликом — без повторного въезда
      { component: still(HomeDashboard), preload: HOME, tap: "[data-notice-action]", persona: PERSONAS.entrepreneur, enter: "cut" },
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
      { component: FeedbackRate, preload: FEEDBACK, tap: '[data-fb-star="3"]' },
      { component: FeedbackStars, preload: FEEDBACK },
      // карточка сама морфится в ответ — без растворения слайда поверх старой карточки
      { component: FeedbackThanks, preload: FEEDBACK, enter: "cut" },
    ],
  ],
  [
    "Предложение о ЗП",
    [
      { component: SalaryNotice, preload: HOME, tap: "[data-notice-action]" },
      { component: SalaryChat, preload: [...HOME, ...ASSISTANT] },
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
      { component: still(KsbOrb), preload: KSB_ONBOARDING },
      { component: still(KsbWelcome), preload: KSB_ONBOARDING },
      { component: still(KsbPersona), preload: KSB_ONBOARDING, tap: '[data-persona="boss"]' },
      { component: BossScreen, preload: BOSS, skeleton: true },
      { component: BossScroll, preload: BOSS },
      { component: BossZoom, preload: BOSS, tap: '[data-mode="expert"]' },
    ],
  ],
  [
    "Узнать сколько денег на счетах",
    [
      { component: ExpertScreen, preload: EXPERT, tap: '[data-part="assistant-bar"]', persona: PERSONAS.expert, skeleton: true },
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
