"use client";

import { AlfyThinking } from "./AlfyThinking";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Grow } from "@/components/motion/Grow";
import { reducedMotion } from "@/components/motion/reducedMotion";
import {
  AssistantActions,
  AssistantText,
  DateTag,
  Placeholder,
  Spacer,
  Suggestions,
  UserMessage,
} from "./messages";
import s from "./AssistantChat.module.css";

/**
 * Диалог с ассистентом, который «проигрывается» сам: сообщения появляются по очереди.
 * Один компонент на все экраны с чатом — меняется только список шагов.
 *
 * Как появляются сообщения (в духе iMessage):
 *  - каждое новое сообщение занимает место плавно: высота строки растёт от 0, и вся
 *    лента мягко уезжает вверх (колонка прижата к низу, над полем ввода);
 *  - пузырь пользователя «выпрыгивает» из правого нижнего угла с лёгким перелётом;
 *  - ответ ассистента: сначала логотип-петля «печатает», потом текст проявляется сверху вниз
 *    мягкой маской с расфокусом, следом — кнопки действий.
 *
 * Диалог, растянутый на несколько слайдов: `history` — то, что уже было на прошлом слайде
 * (рисуется сразу, без анимации), `steps` — что доигрывается на этом. Шаг `remove` плавно
 * схлопывает элемент по `id` (например, подсказки после выбора или кнопки действий, которые
 * переезжают под новый ответ).
 */

type Id = { id?: string };
export type ChatStep =
  | (Id & { kind: "tag"; text: string })
  | (Id & {
      kind: "user";
      text: ReactNode;
      time: string;
      width?: number;
      /** Продолжение предыдущей реплики, растёт вслед за уходящей формой. */
      grouped?: boolean;
      /** Сразу отвести место под ответ, пока складывается форма. */
      withNext?: boolean;
    })
  | (Id & {
      kind: "assistant";
      content: ReactNode;
      actions?: boolean;
      /** Первое сообщение ассистента в ленте (без вопроса над ним) — больше отступ сверху */
      first?: boolean;
      /** Сколько «печатает» до ответа, мс (0 — без точек) */
      typingMs?: number;
      /** Вместо трёх точек — значок ассистента и подпись («Считаю баллы...») */
      thinking?: string;
    })
  /** Серая заглушка будущего виджета */
  | (Id & { kind: "placeholder"; label: string; height: number; typingMs?: number })
  /** Готовый блок (график и т. п.) — проявляется как текст ответа */
  | (Id & { kind: "widget"; content: ReactNode })
  | (Id & { kind: "actions" })
  | (Id & {
      kind: "suggestions";
      items: string[];
      /** Появиться вместе с текстом предыдущего ответа, а не после паузы за ним */
      withAnswer?: boolean;
    })
  | (Id & { kind: "spacer"; height: number })
  /** withNext освобождает место одновременно с появлением следующей реплики. */
  | { kind: "remove"; id: string; withNext?: boolean };

type Shown = Exclude<ChatStep, { kind: "remove" }>;

/** Паузы сценария, мс */
const GAP_AFTER_TAG = 280;
const GAP_AFTER_USER = 650;
const TYPING_MS = 1100;
const TEXT_REVEAL_MS = 900;
const GAP_AFTER_ASSISTANT = 900;
const GAP_AFTER_TEXT = 450;
const GAP_AFTER_BLOCK = 500;
const GAP_AFTER_REMOVE = 380;
const SUGGESTION_STAGGER = 90;

type Phase = "typing" | "text" | "done";
/** step — индекс в общем списке (history + показываемые steps); remove — id */
type Event = { at: number; step?: number; phase?: Phase; remove?: string };

function schedule(steps: ChatStep[], offset: number): Event[] {
  const events: Event[] = [];
  let t = 0;
  let i = offset;
  /** Когда начал проявляться текст последнего ответа ассистента */
  let answerAt = 0;
  steps.forEach((step) => {
    if (step.kind === "remove") {
      events.push({ at: t, remove: step.id });
      if (!step.withNext) t += GAP_AFTER_REMOVE;
      return;
    }
    const n = i++;
    switch (step.kind) {
      case "tag":
        events.push({ at: t, step: n });
        t += GAP_AFTER_TAG;
        break;
      case "user":
        events.push({ at: t, step: n });
        if (!step.withNext) t += GAP_AFTER_USER;
        break;
      case "spacer":
        events.push({ at: t, step: n });
        break;
      case "actions":
        events.push({ at: t, step: n });
        t += GAP_AFTER_TEXT;
        break;
      case "suggestions":
        // вместе с ответом, но сверху вниз: подсказки — когда текст ответа уже проявился до низа
        if (step.withAnswer) t = answerAt + TEXT_REVEAL_MS * 0.75;
        events.push({ at: t, step: n });
        t += step.items.length * SUGGESTION_STAGGER + GAP_AFTER_BLOCK;
        break;
      case "widget":
        events.push({ at: t, step: n });
        t += TEXT_REVEAL_MS * 0.6 + GAP_AFTER_BLOCK;
        break;
      case "placeholder":
      case "assistant": {
        const typing = step.typingMs ?? (step.kind === "assistant" ? TYPING_MS : 0);
        events.push({ at: t, step: n, phase: typing > 0 ? "typing" : "text" });
        if (typing > 0) events.push({ at: t + typing, step: n, phase: "text" });
        answerAt = t + typing;
        t += typing + TEXT_REVEAL_MS * 0.6;
        if (step.kind === "assistant" && step.actions) {
          events.push({ at: t, step: n, phase: "done" });
          t += GAP_AFTER_ASSISTANT;
        } else t += step.kind === "assistant" ? GAP_AFTER_TEXT : GAP_AFTER_BLOCK;
        break;
      }
    }
  });
  // события читаются префиксом (fired), а `withAnswer` ставит подсказки раньше пред. событий
  return events.sort((x, y) => x.at - y.at);
}

export function AssistantChat({
  history = [],
  steps,
  active,
  startDelay = 0,
  onDone,
}: {
  /** Уже показанное (прошлый слайд) — сразу и без анимации */
  history?: ChatStep[];
  steps: ChatStep[];
  /** Пока false — новые шаги не идут; стал true — сценарий пошёл */
  active: boolean;
  startDelay?: number;
  /** Последнее сообщение показано полностью */
  onDone?: () => void;
}) {
  const past = useMemo(() => history.filter((x): x is Shown => x.kind !== "remove"), [history]);
  const pastRemoved = useMemo(
    () => new Set(history.flatMap((x) => (x.kind === "remove" ? [x.id] : []))),
    [history],
  );
  const items = useMemo(
    () => [...past, ...steps.filter((x): x is Shown => x.kind !== "remove")],
    [past, steps],
  );
  const events = useMemo(() => schedule(steps, past.length), [steps, past.length]);
  const [fired, setFired] = useState(0);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });

  useEffect(() => {
    if (!active) return;
    if (reducedMotion()) {
      const id = setTimeout(() => {
        setFired(events.length);
        if (events.length) doneRef.current?.();
      });
      return () => clearTimeout(id);
    }
    // Удаление подсказок и вставка сообщения с одной отметкой времени — один рендер.
    const timers: ReturnType<typeof setTimeout>[] = [];
    events.forEach((e, i) => {
      if (e.at === events[i + 1]?.at) return;
      timers.push(setTimeout(() => setFired((f) => Math.max(f, i + 1)), startDelay + e.at));
    });
    const last = events.at(-1);
    if (last) timers.push(setTimeout(() => doneRef.current?.(), startDelay + last.at + TEXT_REVEAL_MS));
    return () => timers.forEach(clearTimeout);
  }, [active, events, startDelay]);

  // Состояние элементов — из уже сработавших событий
  const state = new Map<number, Phase | true>();
  const removed = new Set(pastRemoved);
  events.slice(0, fired).forEach((e) => {
    if (e.remove) removed.add(e.remove);
    else if (e.step !== undefined) state.set(e.step, e.phase ?? true);
  });

  return (
    <>
      {items.map((item, i) => {
        const isPast = i < past.length;
        if (isPast && item.id && pastRemoved.has(item.id)) return null;
        const st = isPast ? "done" : state.get(i);
        if (!st) return null;
        return (
          <Grow
            key={item.id ?? i}
            className={[
              s.row,
              item.kind === "user" && item.grouped && s.grouped,
              item.kind === "user" && item.withNext && s.withNext,
            ].filter(Boolean).join(" ")}
            innerClassName={item.kind === "tag" ? s.center : undefined}
            appear={!isPast}
            collapsed={!!item.id && removed.has(item.id)}
          >
            <Item item={item} phase={st === true ? "done" : st} animate={!isPast} />
          </Grow>
        );
      })}
    </>
  );
}

function Item({ item, phase, animate }: { item: Shown; phase: Phase; animate: boolean }) {
  const a = (cls: string) => (animate ? cls : undefined);
  switch (item.kind) {
    case "tag":
      return <DateTag className={a(s.tag)}>{item.text}</DateTag>;
    case "user":
      return (
        <UserMessage className={a(s.user)} width={item.width} time={item.time}>
          {item.text}
        </UserMessage>
      );
    case "spacer":
      return <Spacer height={item.height} />;
    case "actions":
      return <AssistantActions className={animate ? s.actionsIn : undefined} />;
    case "widget":
      return <div className={a(s.text)}>{item.content}</div>;
    case "suggestions":
      return <Suggestions group={item.id} items={item.items} className={a(s.suggestions)} />;
    case "placeholder":
      if (phase === "typing") return <Typing />;
      return <Placeholder label={item.label} height={item.height} className={a(s.text)} />;
    case "assistant":
      if (phase === "typing") return item.thinking ? <Thinking label={item.thinking} /> : <Typing />;
      return (
        <div data-msg="assistant">
          <AssistantText first={item.first} className={a(s.text)}>
            {item.content}
          </AssistantText>
          {item.actions && (
            <AssistantActions
              className={!animate ? undefined : phase === "done" ? `${s.actions} ${s.actionsOn}` : s.actions}
            />
          )}
        </div>
      );
  }
}

function Thinking({ label }: { label: string }) {
  return (
    <div className={s.thinking} aria-label="Ассистент думает" data-cue-busy="">
      <AlfyThinking />
      <span className={s.thinkingLabel}>{label}</span>
    </div>
  );
}

function Typing() {
  return (
    <div className={s.typing} aria-label="Ассистент печатает" data-cue-busy="">
      <AlfyThinking />
    </div>
  );
}
