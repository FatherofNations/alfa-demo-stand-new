"use client";

/* eslint-disable @next/next/no-img-element -- локальные SVG-иконки в нативных <img> */
import { useEffect, useState, type CSSProperties } from "react";
import type { SlideProps } from "@/scenarios";
import { AssistantChat, type ChatStep } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import { ChatWizard, useWizardPlayback, wizardShell, type WizardStep } from "@/components/assistant/ChatWizard";
import { LiveAssistant } from "@/components/AssistantCharacter/LiveAssistant";
import { useLater } from "@/components/motion/Camera";
import { Picture } from "@/components/Picture/Picture";
import { FeedbackCard, FeedbackResult } from "@/components/FeedbackCard/FeedbackCard";
import { useTapThen } from "@/components/TapCue/tapCue";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { asset } from "@/lib/basePath";
import { BalancesAnswer, KSB_BALANCES_QUESTION, KSB_STATEMENT_SUGGESTION } from "@/slides/large/chat/BalancesAnswer";
import { ExpertDashboard } from "./ExpertDashboard";
import { EXPERT_ACCOUNT } from "./scenarioData";
import s from "./Balances.module.css";

/**
 * «Узнать сколько денег на счетах» (Figma 7293:153262): сразу после мультибанка.
 *  7293:157218 / 157283 — с дашборда открывается Альфа-Интеллект, вопрос и таблица остатков по счетам;
 *  7293:157407 — подсказка «Скачать выписку…»: поле ввода вырастает в форму «Остался только формат»;
 *  7293:157348 — форма сворачивается обратно в поле, ассистент присылает PDF;
 *  7293:161172 / 8424:195696 — чат закрывается, из шарика выезжает опрос, комментарий, «Отправить».
 * Движение — как в остальных чатах (AssistantRise / AssistantChat) и в отзыве ММБ: пружины, масштаб от
 * точки, из которой элемент вырастает, расфокус на входе и выходе.
 */

const THREADS = [{ title: "Остатки на счетах", active: true }];

const expertHeader = {
  account: EXPERT_ACCOUNT,
  companyLogo: "branches",
  roleAvatar: "ksb-expert/expert-avatar",
} as const;

const shellProps = { ...expertHeader, threads: THREADS };

const BALANCES: ChatStep[] = [
  { kind: "tag", text: "Сегодня" },
  { kind: "user", text: KSB_BALANCES_QUESTION, time: "12:30" },
  { kind: "assistant", content: <BalancesAnswer />, actions: true },
  { id: "statement-hint", kind: "suggestions", items: [KSB_STATEMENT_SUGGESTION] },
];

const ASK: ChatStep[] = [
  { kind: "remove", id: "statement-hint" },
  { kind: "user", text: <>Скачать выписку за месяц<br />по всем счетам</>, time: "12:30", width: 336 },
  {
    kind: "assistant",
    content: "Для формирования выписки понадобится уточнить несколько деталей. Выберите параметры далее",
  },
];

const READY: ChatStep[] = [
  {
    kind: "assistant",
    content: <StatementAnswer account="всем счетам" through={12} />,
    actions: true,
  },
];

const AFTER_ASK = [...BALANCES, ...ASK];
const ALL = [...AFTER_ASK, ...READY];

const Dashboard = () => <ExpertDashboard view="banks" />;

/* ── Чат ── */

/** Курсор ставит фокус в строку дашборда. После набора вопроса чат поднимается автоматически. */
export function BalancesPrompt({ active }: SlideProps) {
  const ready = useLater(active, 120);
  const focused = useTapThen(active && ready, "[data-assistant-field]");
  const [length, setLength] = useState(0);
  const question = KSB_BALANCES_QUESTION;
  useEffect(() => {
    if (!active || !focused) return;
    if (reducedMotion()) {
      const id = setTimeout(() => setLength(question.length));
      return () => clearTimeout(id);
    }
    const timers = Array.from(question, (_, i) => setTimeout(() => setLength(i + 1), 300 + i * 55));
    return () => timers.forEach(clearTimeout);
  }, [active, focused, question]);

  return (
    <>
      <ExpertDashboard view="banks" bankFocus="settled" question={focused ? question.slice(0, length) : undefined} />
      {length < question.length && <span data-cue-busy="" hidden />}
    </>
  );
}

export function BalancesChat({ active }: SlideProps) {
  const [opened, setOpened] = useState(false);
  return (
    <AssistantRise active={active} from={<ExpertDashboard view="banks" bankFocus="settled" question={KSB_BALANCES_QUESTION} />} onOpened={() => setOpened(true)}>
      <AssistantShell {...shellProps} className={s.balances} footer={<FormatForm state="closed" />}>
        <AssistantChat steps={BALANCES} active={opened} startDelay={150} />
      </AssistantShell>
    </AssistantRise>
  );
}

/** Нажата подсказка: вопрос, ответ и — когда он проявился — поле ввода вырастает в форму */
export function StatementAsk({ active }: SlideProps) {
  const [asked, setAsked] = useState(false);
  return (
    <AssistantShell {...shellProps} className={asked ? `${s.balances} ${s.formOpen}` : s.balances} footer={<FormatForm state={asked ? "open" : "closed"} />}>
      <AssistantChat history={BALANCES} steps={ASK} active={active} onDone={() => setAsked(true)} />
      {!asked && <span data-cue-busy="" hidden />}
    </AssistantShell>
  );
}

/** Курсор выбрал PDF: метка залилась, кнопка ожила */
export function StatementFormat({ active }: SlideProps) {
  const picked = useLater(active, 40);
  return (
    <AssistantShell {...shellProps} className={`${s.balances} ${s.formOpen}`} footer={<FormatForm state="open" picked={picked} />}>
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
      className={closing ? s.balances : `${s.balances} ${s.formOpen}`}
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

const DEPOSIT_THREADS = [{ title: "Выписка по депозиту", active: true }, { title: "Остатки на счетах" }];
const depositShell = { ...expertHeader, threads: DEPOSIT_THREADS };

const DEPOSIT_ASK: ChatStep[] = [
  { kind: "tag", text: "Сегодня" },
  { kind: "user", text: "Помоги сформировать выписку с операциями по депозитному счёту.", time: "12:30", width: 336 },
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
  {
    kind: "assistant",
    thinking: "Думаю...",
    typingMs: 1800,
    content: <StatementAnswer account="депозитному счёту ••9090" through={11} />,
    actions: true,
  },
];

const DEPOSIT_ALL = [...DEPOSIT_ASK, ...DEPOSIT_READY];

function StatementAnswer({ account, through }: { account: string; through: number }) {
  return (
    <>
      <p>Выписка в PDF по {account} с 1 по {through} декабря 2026 года уже готова.</p>
      <div className={s.file}>
        <span className={s.fileIcon}>
          <img src={asset("/svg/ksb/document-pdf.svg")} alt="" width={16} height={20} draggable={false} />
        </span>
        <span className={s.fileText}>
          <span className={s.fileName}>Выписка за декабрь.pdf</span>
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

/** Автоматический выбор счёта, периода и формата. Подтверждение на следующем слайде. */
export function DepositSteps({ active, onDone }: SlideProps) {
  const { step, picked, ready } = useWizardPlayback(active, WIZARD);
  useEffect(() => {
    if (!active || !ready) return;
    const id = window.setTimeout(onDone, reducedMotion() ? 0 : 1100);
    return () => window.clearTimeout(id);
  }, [active, ready, onDone]);
  return (
    <AssistantShell
      {...depositShell}
      className={`${s.chat} ${wizardShell(WIZARD[step])}`}
      footer={
        <>
          {/* пока форма заполняется, слайд занят — «Далее» ждёт */}
          {active && <span data-cue-busy="" hidden />}
          <ChatWizard steps={WIZARD} state="open" step={step} picked={picked} continued={step === 0 ? "question" : undefined} />
        </>
      }
    >
      <AssistantChat history={DEPOSIT_ASK} steps={[]} active={false} />
    </AssistantShell>
  );
}

/** Курсор нажимает «Сформировать выписку», затем параметры уходят в чат и приходит файл. */
export function DepositReady({ active }: SlideProps) {
  const ready = useLater(active, 120);
  const sent = useTapThen(active && ready, "[data-wizard-next]");
  const last = WIZARD.length - 1;
  return (
    <AssistantShell
      {...depositShell}
      className={sent ? s.chat : `${s.chat} ${wizardShell(WIZARD[last])}`}
      footer={
        <>
          {active && !sent && <span data-cue-busy="" hidden />}
          <ChatWizard steps={WIZARD} state={sent ? "closing" : "open"} step={last} picked continued="selection" />
        </>
      }
    >
      <AssistantChat history={DEPOSIT_ASK} steps={DEPOSIT_READY} active={active && sent} startDelay={520} />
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
        <AssistantShell {...shellProps} className={s.balances}>
          <AssistantChat history={ALL} steps={[]} active={false} />
        </AssistantShell>
      </AssistantRise>
      <Wash enter />
      <FeedbackCard segment="large" stage="rate" active={active} />
      <Orb enter />
    </div>
  );
}

/** После оценки карточка вытягивается вверх и в ней печатается комментарий. */
export function BalancesComment({ active }: SlideProps) {
  return (
    <div className={s.page}>
      <Dashboard />
      <Wash />
      <FeedbackCard segment="large" stage="comment" active={active} />
      <Orb />
    </div>
  );
}

/** После отправки сохраняем подсветку и шарик до перехода в чат. */
export function BalancesHelp({ active, onDone }: SlideProps) {
  return (
    <div className={s.page}>
      <Dashboard />
      <Wash />
      <FeedbackResult segment="large" active={active} onChat={onDone} />
      <Orb />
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
function Orb({ enter = false }: { enter?: boolean }) {
  return (
    <div className={s.orb} data-in={enter || undefined} aria-hidden>
      <LiveAssistant className={s.orbLive} gaze={[14, -10]} />
    </div>
  );
}
