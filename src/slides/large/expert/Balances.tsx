"use client";

/* eslint-disable @next/next/no-img-element -- локальные SVG-иконки в нативных <img> */
import { useEffect, useState, type CSSProperties } from "react";
import type { SlideProps } from "@/scenarios";
import { AssistantChat, type ChatStep } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import { LiveAssistant } from "@/components/AssistantCharacter/LiveAssistant";
import { useLater } from "@/components/motion/Camera";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { asset } from "@/lib/basePath";
import { BalancesAnswer, KSB_BALANCES_QUESTION, KSB_STATEMENT_SUGGESTION } from "@/slides/large/chat/BalancesAnswer";
import { ExpertDashboard } from "./ExpertDashboard";
import s from "./Balances.module.css";

/**
 * «Узнать сколько денег на счетах» (Figma 7293:153262): сразу после мультибанка.
 *  7293:157218 / 157283 — с дашборда открывается Альфа-Интеллект, вопрос и таблица остатков по счетам;
 *  7293:157407 — подсказка «Скачать выписку…»: поле ввода вырастает в форму «Остался только формат»;
 *  7293:157348 — форма сворачивается обратно в поле, ассистент отвечает, что выписка готовится;
 *  7293:161172 / 162971 — чат закрывается, из шарика выезжает опрос; две звезды, комментарий, «Отправить».
 * Движение — как в остальных чатах (AssistantRise / AssistantChat) и в отзыве ММБ: пружины, масштаб от
 * точки, из которой элемент вырастает, расфокус на входе и выходе.
 */

const EXPERT_ACCOUNT = {
  company: "Филиалы северо-запад",
  name: "Высоцкий В.В.",
  role: "Финансовый эксперт",
};

const THREADS = [{ title: "Остатки на счетах", active: true }];

const shellProps = {
  threads: THREADS,
  account: EXPERT_ACCOUNT,
  companyLogo: "ksb-expert/company-marks",
  roleAvatar: "ksb-expert/expert-avatar",
} as const;

const BALANCES: ChatStep[] = [
  { kind: "tag", text: "Сегодня" },
  { kind: "user", text: KSB_BALANCES_QUESTION, time: "12:30" },
  { kind: "assistant", content: <BalancesAnswer />, actions: true },
  { id: "statement-hint", kind: "suggestions", items: [KSB_STATEMENT_SUGGESTION] },
];

const ASK: ChatStep[] = [
  { kind: "remove", id: "statement-hint" },
  { kind: "user", text: <>Скачать выписку за месяц<br />по всем счетам</>, time: "12:30", width: 336 },
  {
    kind: "assistant",
    content: "Для формирования выписки понадобится уточнить несколько деталей. Выберите параметры далее — и я сразу сформирую выписку!",
  },
];

const READY: ChatStep[] = [
  {
    kind: "assistant",
    content: "Выписка в PDF по всем счетам за период с 1 по 12 декабря 2026 года уже готовится — она появится в разделе Готовые выписки",
  },
];

const AFTER_ASK = [...BALANCES, ...ASK];
const ALL = [...AFTER_ASK, ...READY];

/** Дашборд, на который возвращаемся из чата: сводка ИИ уже про депозит (как в «Прогнозе») */
const Dashboard = () => <ExpertDashboard summary="deposit" view="banks" />;

/* ── Чат ── */

export function BalancesChat({ active }: SlideProps) {
  const [opened, setOpened] = useState(false);
  return (
    <AssistantRise active={active} from={<ExpertDashboard view="banks" />} onOpened={() => setOpened(true)}>
      <AssistantShell {...shellProps} className={s.chat} footer={<FormatForm state="closed" />}>
        <AssistantChat steps={BALANCES} active={opened} startDelay={150} />
      </AssistantShell>
    </AssistantRise>
  );
}

/** Нажата подсказка: вопрос, ответ и — когда он проявился — поле ввода вырастает в форму */
export function StatementAsk({ active }: SlideProps) {
  const [asked, setAsked] = useState(false);
  return (
    <AssistantShell {...shellProps} className={asked ? `${s.chat} ${s.formOpen}` : s.chat} footer={<FormatForm state={asked ? "open" : "closed"} />}>
      <AssistantChat history={BALANCES} steps={ASK} active={active} onDone={() => setAsked(true)} />
    </AssistantShell>
  );
}

/** Курсор выбрал PDF: метка залилась, кнопка ожила */
export function StatementFormat({ active }: SlideProps) {
  const picked = useLater(active, 40);
  return (
    <AssistantShell {...shellProps} className={`${s.chat} ${s.formOpen}`} footer={<FormatForm state="open" picked={picked} />}>
      <AssistantChat history={AFTER_ASK} steps={[]} active={false} />
    </AssistantShell>
  );
}

/** «Сформировать»: форма складывается обратно в поле, следом — ответ ассистента */
export function StatementReady({ active }: SlideProps) {
  const closing = useLater(active, 60);
  return (
    <AssistantShell
      {...shellProps}
      className={closing ? s.chat : `${s.chat} ${s.formOpen}`}
      footer={<FormatForm state={closing ? "closing" : "open"} picked />}
    >
      <AssistantChat history={AFTER_ASK} steps={READY} active={active} startDelay={520} />
    </AssistantShell>
  );
}

const FORMATS = ["PDF", "Excel", "1С"] as const;

/**
 * Форма «Остался только формат» (Figma 7293:157465, FooterContent 824×202): вырастает из поля ввода
 * вверх — рамка раскрывается снизу, как sheet в iOS; вопрос и метки всплывают из расфокуса.
 */
function FormatForm({ state, picked = false }: { state: "closed" | "open" | "closing"; picked?: boolean }) {
  return (
    <div className={s.form} data-state={state} aria-hidden={state === "closed" || undefined}>
      <div className={s.formGlow} />
      <div className={s.formCard}>
        <div className={s.formBody}>
          <h3 className={s.formTitle}>Остался только формат</h3>
          <div className={s.tags}>
            {FORMATS.map((format, i) => (
              <span
                key={format}
                className={s.tag}
                data-format={format}
                data-on={(picked && i === 0) || undefined}
                style={{ "--i": i } as CSSProperties}
              >
                {format}
              </span>
            ))}
          </div>
        </div>
        <div className={s.formField}>
          <span className={s.formPlaceholder}>Введите свой вариант</span>
          <span className={s.formSubmit} data-statement-submit="" data-on={picked || undefined}>
            Сформировать
          </span>
        </div>
      </div>
    </div>
  );
}

/* ── Отзыв ── */

/** Чат закрывается обратно в дашборд, из шарика выезжает опрос */
export function BalancesFeedback({ active }: SlideProps) {
  return (
    <div className={s.page}>
      <AssistantRise reverse active={active} from={<Dashboard />}>
        <AssistantShell {...shellProps} className={s.chat}>
          <AssistantChat history={ALL} steps={[]} active={false} />
        </AssistantShell>
      </AssistantRise>
      <FeedbackCard stage="rate" active={active} />
      <Orb enter />
    </div>
  );
}

/** Две звезды → карточка вытягивается вверх: «Расскажите подробнее», комментарий печатается */
export function BalancesComment({ active }: SlideProps) {
  return (
    <div className={s.page}>
      <Dashboard />
      <FeedbackCard stage="comment" active={active} />
      <Orb />
    </div>
  );
}

/** «Отправить»: карточка складывается обратно в шарик, шарик уходит за край */
export function BalancesSent({ active }: SlideProps) {
  const gone = useLater(active, 60);
  return (
    <div className={s.page}>
      <Dashboard />
      <FeedbackCard stage="comment" active={false} done gone={gone} />
      <Orb gone={gone} />
    </div>
  );
}

const RATING = 2;
const COMMENT = "Не смог найти в выписке операции по депозитному счету";

/** Шаги по таймерам, пока слайд активен; при reduced motion — сразу последний */
function useSteps(active: boolean, times: readonly number[]) {
  const [step, setStep] = useState(0);
  const key = times.join();
  useEffect(() => {
    if (!active) return;
    if (reducedMotion()) {
      const id = setTimeout(() => setStep(times.length));
      return () => clearTimeout(id);
    }
    const ids = times.map((t, i) => setTimeout(() => setStep((v) => Math.max(v, i + 1)), t));
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- times задаются константами
  }, [active, key]);
  return step;
}

/** Звёзды по очереди, затем карточка растёт, затем комментарий набирается по буквам */
const STAR_TIMES = [120, 230];
const GROW_AT = 520;
const TYPE_FROM = 1150;
const TYPE_STEP = 28;
const COMMENT_TIMES = [
  ...STAR_TIMES,
  GROW_AT,
  ...Array.from(COMMENT, (_, i) => TYPE_FROM + i * TYPE_STEP),
] as const;

function FeedbackCard({
  stage,
  active,
  done = false,
  gone = false,
}: {
  stage: "rate" | "comment";
  active: boolean;
  /** Всё уже заполнено (слайд после «Отправить») */
  done?: boolean;
  gone?: boolean;
}) {
  const step = useSteps(stage === "comment" && active, COMMENT_TIMES);
  const filled = stage === "rate" ? 0 : done ? RATING : Math.min(step, RATING);
  const open = done || step > STAR_TIMES.length;
  const typed = done ? COMMENT.length : Math.max(0, step - STAR_TIMES.length - 1);
  return (
    <section
      className={s.card}
      data-in={stage === "rate" || undefined}
      data-open={open || undefined}
      data-gone={gone || undefined}
      aria-label="Оценка"
    >
      <h2 className={s.cardTitle}>Ваше мнение – это важно</h2>
      <img className={s.close} src={asset("/svg/feedback/cross.svg")} alt="" width={24} height={24} draggable={false} />
      <p className={s.cardText}>
        Поделитесь, насколько вы довольны сервисом. Ваши отзывы помогают нам улучшать удобство, функциональность
        и безопасность для вас
      </p>
      <Stars filled={filled} />
      <div className={s.more} aria-hidden={!open || undefined}>
        <p className={s.moreTitle}>Расскажите подробнее</p>
        {/* пока комментарий набирается, плеер не жмёт «Отправить» сам (см. SlideViewport) */}
        <div className={s.comment} data-cue-busy={(stage === "comment" && active && !done && typed < COMMENT.length) || undefined}>
          <span className={s.commentLabel}>Комментарий</span>
          <span className={s.commentValue}>
            {COMMENT.slice(0, typed)}
            {!done && typed > 0 && typed < COMMENT.length && <i className={s.caret} />}
          </span>
        </div>
        <span className={s.send} data-fb-send="">Отправить</span>
      </div>
    </section>
  );
}

/** Звезда из макета (Star, 55.5×53.1 в ячейке 69×64) — та же, что в отзыве ММБ */
const STAR_PATH =
  "M25.175 1.4901C26.3322 -0.496699 29.2024 -0.496702 30.3597 1.4901L37.447 13.6583C37.8709 14.3861 38.5812 14.9022 39.4044 15.0804L53.1671 18.0607C55.4143 18.5473 56.3012 21.2771 54.7693 22.9916L45.3868 33.4922C44.8256 34.1203 44.5542 34.9553 44.6391 35.7933L46.0576 49.8034C46.2892 52.0909 43.9671 53.778 41.8631 52.8509L28.9771 47.1724C28.2063 46.8328 27.3283 46.8328 26.5576 47.1724L13.6715 52.8509C11.5675 53.778 9.24543 52.0909 9.47704 49.8034L10.8956 35.7933C10.9804 34.9553 10.7091 34.1203 10.1479 33.4922L0.765367 22.9916C-0.766598 21.2771 0.120359 18.5473 2.36752 18.0607L16.1302 15.0804C16.9534 14.9022 17.6638 14.3861 18.0877 13.6583L25.175 1.4901Z";

function Stars({ filled }: { filled: number }) {
  return (
    <div className={s.stars}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={s.star} data-fb-star={n} data-on={n <= filled || undefined} style={{ "--i": n - 1 } as CSSProperties}>
          <svg viewBox="0 0 55.5346 53.1101" aria-hidden>
            <path d={STAR_PATH} />
          </svg>
          <b>{n}</b>
        </span>
      ))}
    </div>
  );
}

/** Живой шарик Альфа-Интеллекта в левом нижнем углу, как в отзыве ММБ */
function Orb({ enter = false, gone = false }: { enter?: boolean; gone?: boolean }) {
  return (
    <div className={s.orb} data-in={enter || undefined} data-gone={gone || undefined} aria-hidden>
      <LiveAssistant className={s.orbLive} gaze={[14, -10]} />
    </div>
  );
}
