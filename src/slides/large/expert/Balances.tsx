"use client";

/* eslint-disable @next/next/no-img-element -- локальные SVG-иконки в нативных <img> */
import { useEffect, useState, type CSSProperties } from "react";
import type { SlideProps } from "@/scenarios";
import { AssistantChat, type ChatStep } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import { ChatWizard, wizardShell, type WizardStep } from "@/components/assistant/ChatWizard";
import { LiveAssistant } from "@/components/AssistantCharacter/LiveAssistant";
import { useLater } from "@/components/motion/Camera";
import { Picture } from "@/components/Picture/Picture";
import { nudgeKeptCursor } from "@/components/TapCue/tapCue";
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
    content: "Для формирования выписки понадобится уточнить несколько деталей. Выберите параметры далее",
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

/** Набираем вопрос в строке дашборда. Когда он дописан, плеер нажимает на поле. */
export function BalancesPrompt({ active }: SlideProps) {
  const [length, setLength] = useState(0);
  const question = KSB_BALANCES_QUESTION;
  useEffect(() => {
    if (!active) return;
    if (reducedMotion()) {
      const id = setTimeout(() => setLength(question.length));
      return () => clearTimeout(id);
    }
    const timers = Array.from(question, (_, i) => setTimeout(() => setLength(i + 1), 300 + i * 55));
    return () => timers.forEach(clearTimeout);
  }, [active, question]);

  return (
    <>
      <ExpertDashboard view="banks" question={question.slice(0, length)} />
      {length < question.length && <span data-cue-busy="" hidden />}
    </>
  );
}

export function BalancesChat({ active }: SlideProps) {
  const [opened, setOpened] = useState(false);
  return (
    <AssistantRise active={active} from={<ExpertDashboard view="banks" question={KSB_BALANCES_QUESTION} />} onOpened={() => setOpened(true)}>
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

/* ── Выписка по депозиту (Figma 7376:157676 … 7376:160900) ──
 * «Перейти в чат»: новый чат, вопрос про депозит, поле ввода вырастает в форму из трёх шагов
 * (счёт → период → формат). Шаги выбираются автоматически, форма складывается, ассистент думает
 * и присылает файл выписки.
 */

const DEPOSIT_THREADS = [{ title: "Выписка по депозиту", active: true }, { title: "Остатки на счетах" }];
const depositShell = { ...shellProps, threads: DEPOSIT_THREADS };

const DEPOSIT_ASK: ChatStep[] = [
  { kind: "tag", text: "Сегодня" },
  { kind: "user", text: "Помоги сформировать выписку с операциями по депозитному счёту.", time: "12:30", width: 336 },
];

const DEPOSIT_READY: ChatStep[] = [
  {
    kind: "user",
    time: "12:30",
    text: (
      <>
        Счёт
        <br />
        Депозитный счёт ••9090 — 405 550,25 ₽
        <br />
        <br />
        Период
        <br />
        Этот месяц (1–11 декабря)
        <br />
        <br />
        Формат
        <br />
        PDF
      </>
    ),
  },
  { kind: "assistant", thinking: "Думаю...", typingMs: 1800, content: <DepositAnswer />, actions: true },
];

const DEPOSIT_ALL = [...DEPOSIT_ASK, ...DEPOSIT_READY];

function DepositAnswer() {
  return (
    <>
      <p>
        Выписка в PDF по счёту Депозитный счёт ••9090 за 1–11 декабря готова.
        <br />
        Если появятся вопросы — обращайтесь в любое время!
      </p>
      <div className={s.file}>
        <span className={s.fileIcon}>
          <img src={asset("/svg/ksb/document-pdf.svg")} alt="" width={16} height={20} draggable={false} />
        </span>
        <span className={s.fileText}>
          <span className={s.fileName}>Выписка за декабрь.pdf</span>
          <span className={s.fileSize}>87 Кб</span>
        </span>
      </div>
    </>
  );
}

const WIZARD: WizardStep[] = [
  {
    label: "Уточняю данные",
    back: true,
    title: "Какой счёт проверить?",
    options: [{ label: "Депозитный счёт ••9090 — 405 550,25 ₽" }, { label: "Депозитный счёт ••4723 — 540 500,38 ₽" }],
    pick: 0,
    submit: "Далее",
  },
  {
    label: "Уточняю данные",
    back: true,
    title: "Укажите период",
    options: [
      { label: "Сегодня" },
      { label: "Вчера" },
      { label: "Этот месяц" },
      { label: "Прошлый месяц" },
      { label: "Этот год" },
      { label: "Выбрать период", calendar: true },
    ],
    pick: 2,
    submit: "Далее",
  },
  {
    label: "Уточняю данные",
    back: true,
    title: "Укажите формат",
    options: [{ label: "PDF" }, { label: "Excel" }, { label: "CSV" }, { label: "1С" }],
    pick: 0,
    submit: "Сформировать выписку",
  },
];

/** «Перейти в чат»: чат поднимается над дашбордом, вопрос — и поле вырастает в форму, шаг 1 */
export function DepositChat({ active }: SlideProps) {
  const [opened, setOpened] = useState(false);
  const [asked, setAsked] = useState(false);
  return (
    <AssistantRise active={active} from={<Dashboard />} onOpened={() => setOpened(true)}>
      <AssistantShell
        {...depositShell}
        className={asked ? `${s.chat} ${wizardShell(WIZARD[0])}` : s.chat}
        footer={<ChatWizard steps={WIZARD} state={asked ? "open" : "closed"} step={0} picked={false} />}
      >
        {active && !asked && <span data-cue-busy="" hidden />}
        <AssistantChat steps={DEPOSIT_ASK} active={opened} startDelay={150} onDone={() => setAsked(true)} />
      </AssistantShell>
    </AssistantRise>
  );
}

/** Форма заполняется сама, без курсора: счёт → «Далее» → период → «Далее» → формат → «Сформировать» */
export function DepositSteps({ active, onDone }: SlideProps) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState(false);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    if (!active) return;
    if (reducedMotion()) {
      const id = setTimeout(() => {
        setStep(2);
        setPicked(true);
        onDone();
      }, 600);
      return () => clearTimeout(id);
    }
    const turn = (to: number) => () => {
      setStep(to);
      setPicked(false);
    };
    const pick = () => setPicked(true);
    // выбор — время его увидеть; новый шаг — время прочитать вопрос
    const plan: [number, () => void][] = [
      [600, pick],
      [1600, turn(1)],
      [2700, pick],
      [3700, turn(2)],
      [4800, pick],
      [5800, () => setBusy(false)],
      [5900, onDone],
    ];
    const ids = plan.map(([t, fn]) => setTimeout(fn, t));
    return () => ids.forEach(clearTimeout);
  }, [active, onDone]);
  return (
    <AssistantShell
      {...depositShell}
      className={`${s.chat} ${wizardShell(WIZARD[step])}`}
      footer={
        <>
          {/* пока форма заполняется, слайд занят — «Далее» ждёт */}
          {active && busy && <span data-cue-busy="" hidden />}
          <ChatWizard steps={WIZARD} state="open" step={step} picked={picked} />
        </>
      }
    >
      <AssistantChat history={DEPOSIT_ASK} steps={[]} active={false} />
    </AssistantShell>
  );
}

/** «Сформировать выписку»: форма складывается в поле, параметры уходят сообщением, ассистент думает и присылает файл */
export function DepositReady({ active }: SlideProps) {
  const closing = useLater(active, 60);
  return (
    <AssistantShell
      {...depositShell}
      className={closing ? s.chat : `${s.chat} ${wizardShell(WIZARD[2])}`}
      footer={<ChatWizard steps={WIZARD} state={closing ? "closing" : "open"} step={2} picked />}
    >
      <AssistantChat history={DEPOSIT_ASK} steps={DEPOSIT_READY} active={active} startDelay={520} />
    </AssistantShell>
  );
}

/** Чат с готовой выпиской — для перехода к «Прогнозу» (закрывается обратно в дашборд) */
export function DepositChatDone() {
  return (
    <AssistantShell {...depositShell} className={s.chat}>
      <AssistantChat history={DEPOSIT_ALL} steps={[]} active={false} />
    </AssistantShell>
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
      <Wash enter />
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
      <Wash />
      <FeedbackCard stage="comment" active={active} />
      <Orb />
    </div>
  );
}

/**
 * «Отправить» (Figma 7332:172643): карточка отзыва складывается обратно в шарик, и из него же
 * выезжает уведомление «Альфа-Интеллект готов помочь» с кнопкой «Перейти в чат».
 */
export function BalancesHelp({ active }: SlideProps) {
  const gone = useLater(active, 60);
  return (
    <div className={s.page}>
      <Dashboard />
      <Wash />
      <FeedbackCard stage="comment" active={false} done gone={gone} />
      <HelpCard show={gone} />
      <Orb />
    </div>
  );
}

function HelpCard({ show }: { show: boolean }) {
  return (
    <section className={`${s.card} ${s.help}`} data-in={show || undefined} hidden={!show} aria-label="Альфа-Интеллект готов помочь">
      <h2 className={s.cardTitle}>Альфа-Интеллект готов помочь</h2>
      <img className={s.close} src={asset("/svg/feedback/cross.svg")} alt="" width={24} height={24} draggable={false} />
      <p className={s.cardText}>Вижу, что вы не нашли операции по депозиту. Давайте проверим параметры и сформируем выписку</p>
      <span className={s.helpButton} data-help-chat="">
        Перейти в чат
      </span>
    </section>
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
  // карточка растёт вверх, и поле комментария встаёт туда, где был курсор после клика по звезде —
  // вместе с ростом курсор одним плавным движением съезжает ниже, к «Отправить», чтобы не закрывать текст
  useEffect(() => {
    if (stage !== "comment" || !active || reducedMotion()) return;
    const id = setTimeout(() => nudgeKeptCursor(52, 800), GROW_AT);
    return () => clearTimeout(id);
  }, [stage, active]);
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

/** Светлое размытое пятно за шариком и карточкой — как в отзыве ММБ */
function Wash({ enter = false }: { enter?: boolean }) {
  return (
    <div className={s.wash} data-in={enter || undefined} aria-hidden>
      <Picture name="feedback/wash" className={s.washImg} />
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
