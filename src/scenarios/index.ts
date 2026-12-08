import type { ComponentType } from "react";
import type { AssetName } from "@/components/Picture/Picture";
import { LoginIntro, LoginTouchId } from "@/slides/small/login/LoginScreens";
import { IntroVideo } from "@/slides/small/intro/IntroVideo";
import { DashboardScreen } from "@/slides/small/dashboard/Dashboard";
import { PointsScreen } from "@/slides/small/assistant/PointsScreen";
import { BenefitsScreen } from "@/slides/small/benefits/BenefitsScreen";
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
  /** Заглушка из public/assets; у слайда с `component` — для предзагрузки и как запасной вид */
  image: AssetName;
  component?: ComponentType<SlideProps>;
  /**
   * Куда «нажать» перед переходом дальше (CSS-селектор внутри слайда): имитация касания,
   * см. components/TapCue. В макете — розовый круг (Ellipse 28250) на кадре.
   */
  tap?: string;
  /** Картинки живой вёрстки — подгружаем заранее, пока смотрят предыдущий слайд */
  preload?: AssetName[];
};

/** Что подгрузить заранее для слайда */
export const slideAssets = (slide: Slide): AssetName[] =>
  slide.component ? (slide.preload ?? []) : [slide.image];

export type Scenario = {
  id: ScenarioId;
  title: string;
  slides: Slide[];
};

const placeholders = (prefix: ScenarioId, count: number): Slide[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-${i + 1}`,
    image: `slides/placeholder-${(i % 5) + 1}` as AssetName,
    alt: `Экран ${i + 1}`,
  }));

/** Figma 6592:354976 «Малый бизнес»: экраны по порядку, подписи подсценариев — как в макете */
const SMALL_CHAPTERS: [chapter: string, count: number][] = [
  ["Вход", 3],
  ["Как менять баллы на рубли", 3],
  ["Оставить отзыв", 4],
  ["Предложение о ЗП", 2],
  ["Пополнить счёт", 2],
  ["Оплатить счёт", 4],
];

const DASHBOARD_ASSETS: AssetName[] = [
  "dashboard/acquiring-video",
  "dashboard/card-mir",
  "dashboard/card-red",
  "dashboard/card-silver",
  "dashboard/clover",
  "dashboard/company",
  "dashboard/discount",
  "dashboard/entrepreneur",
  "dashboard/guarantee",
  "dashboard/outlined-tile",
  "dashboard/protection",
  "dashboard/tariff",
];
const FEEDBACK_ASSETS: AssetName[] = [
  "accountant/avatar",
  "accountant/business-one",
  "accountant/card-promo",
  "accountant/cash-promo",
  "accountant/company",
  "accountant/payroll-promo",
  "accountant/pie-task",
  "accountant/prize",
  "accountant/tariff-task",
  "accountant/transfer-task",
  "feedback/sparkles",
  "feedback/wash",
  "feedback/writing-hand",
];
const BENEFITS_ASSETS: AssetName[] = [
  "benefits/alfa",
  "benefits/coin-left",
  "benefits/coin-lion",
  "benefits/coin-right",
  "benefits/drum",
  "benefits/friend",
  "benefits/games",
  "benefits/peach",
  "benefits/pyatnitsa",
  "benefits/vkusvill",
  "benefits/yandex-business",
  "benefits/yandex-direct",
];
const ASSISTANT_ASSETS: AssetName[] = [
  "assistant/avatar",
  "assistant/company",
  "assistant/footer-bg",
];

/** Живая вёрстка по номеру экрана (с 1); остальные пока заглушки */
const SMALL_LIVE: Record<
  number,
  Pick<Slide, "component" | "preload" | "tap">
> = {
  1: {
    component: LoginIntro,
    preload: ["login/gradient"],
    tap: "[data-login-action]",
  },
  2: { component: LoginTouchId, preload: ["login/gradient"] },
  3: { component: IntroVideo, preload: ["intro/poster", "login/gradient", ...DASHBOARD_ASSETS] },
  4: {
    component: DashboardScreen,
    preload: DASHBOARD_ASSETS,
    tap: "[data-prompt]",
  },
  5: {
    component: PointsScreen,
    preload: [...DASHBOARD_ASSETS, ...ASSISTANT_ASSETS],
    tap: '[data-link="benefits"]',
  },
  6: {
    component: BenefitsScreen,
    preload: [...DASHBOARD_ASSETS, ...ASSISTANT_ASSETS, ...BENEFITS_ASSETS],
  },
  7: { component: FeedbackRate, preload: FEEDBACK_ASSETS },
  8: { component: FeedbackDetails, preload: FEEDBACK_ASSETS },
  9: {
    component: FeedbackTyping,
    preload: FEEDBACK_ASSETS,
    tap: '[data-fb="submit"]',
  },
  10: { component: FeedbackReply, preload: FEEDBACK_ASSETS },
  11: {
    component: SalaryNotice,
    preload: DASHBOARD_ASSETS,
    tap: "[data-notice] > p, [data-notice] > p + span",
  },
  12: {
    component: SalaryChat,
    preload: [...DASHBOARD_ASSETS, ...ASSISTANT_ASSETS],
    tap: '[data-suggestion="0"]',
  },
  13: { component: SalaryTransfer, preload: ASSISTANT_ASSETS },
  14: { component: SalaryDone, preload: ASSISTANT_ASSETS },
  15: {
    component: InvoiceNotice,
    preload: [...DASHBOARD_ASSETS, ...ASSISTANT_ASSETS],
    tap: "[data-notice] > p, [data-notice] > p + span",
  },
  16: {
    component: InvoiceChat,
    preload: [...DASHBOARD_ASSETS, ...ASSISTANT_ASSETS],
  },
  17: { component: InvoiceCheck, preload: ASSISTANT_ASSETS },
  18: { component: InvoicePaid, preload: ASSISTANT_ASSETS },
};

const smallSlides: Slide[] = SMALL_CHAPTERS.flatMap(([chapter, count]) =>
  Array.from({ length: count }, () => chapter),
).map((chapter, i) => {
  const n = String(i + 1).padStart(2, "0");
  return {
    id: `small-${n}`,
    chapter,
    alt: `${chapter}, экран ${i + 1}`,
    image: `slides/small/${n}` as AssetName,
    ...SMALL_LIVE[i + 1],
  };
});

export const scenarios: Record<ScenarioId, Scenario> = {
  small: { id: "small", title: "Малый бизнес", slides: smallSlides },
  large: {
    id: "large",
    title: "Крупный бизнес",
    slides: placeholders("large", 5),
  },
};
