"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useLater } from "@/components/motion/Camera";
import { Grow } from "@/components/motion/Grow";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { playTapChain } from "@/components/TapCue/tapChain";
import { isNavLocked, nudgeKeptCursor, useNavLocked } from "@/components/TapCue/tapCue";
import type { ScenarioId } from "@/scenarios";
import s from "./FeedbackCard.module.css";

export type FeedbackStage = "rate" | "comment" | "sent";

const RATING = 3;
export const FEEDBACK_CHAT = "[data-help-chat]";
export const FEEDBACK_STAR = `[data-fb-star="${RATING}"]`;

const COPY = {
  small: {
    question: "Поделитесь, насколько вы довольны обменом баллов на рубли.",
    comment: "Всё хорошо, но нет предела совершенству) Я вообще забыла про эти баллы. Было бы здорово, если бы они обменивались автоматически",
    title: "Увидел ваш отзыв об обмене баллов",
    help: "Пока автоматического обмена нет, но я могу напоминать вам, когда накопится нужное количество баллов.",
    action: "Настроить напоминание",
  },
  large: {
    question: "Поделитесь, насколько вы довольны сервисом. Ваши отзывы помогают нам улучшать удобство, функциональность и безопасность для вас",
    comment: "Не смогла найти в выписке операции по депозитному счёту",
    title: "Альфа-Интеллект готов помочь",
    help: "Вижу, что вы не нашли операции по депозиту. Давайте проверим параметры и сформируем выписку",
    action: "Перейти в чат",
  },
};
const FEATURES = "Наличие нужных функций";
const REASONS = ["Удобство использования", "Полнота информации", "Стабильность", FEATURES];

const STAR_TIMES = Array.from({ length: RATING }, (_, i) => 120 + i * 110);
const FADE_AT = STAR_TIMES[RATING - 1] + 180;
const OPEN_AT = FADE_AT + 200;
const DETAILS_READY = OPEN_AT + 850;

/** Звезда из макета (Star, 55.5×53.1 в ячейке 69×64) */
const STAR_PATH =
  "M25.175 1.4901C26.3322 -0.496699 29.2024 -0.496702 30.3597 1.4901L37.447 13.6583C37.8709 14.3861 38.5812 14.9022 39.4044 15.0804L53.1671 18.0607C55.4143 18.5473 56.3012 21.2771 54.7693 22.9916L45.3868 33.4922C44.8256 34.1203 44.5542 34.9553 44.6391 35.7933L46.0576 49.8034C46.2892 52.0909 43.9671 53.778 41.8631 52.8509L28.9771 47.1724C28.2063 46.8328 27.3283 46.8328 26.5576 47.1724L13.6715 52.8509C11.5675 53.778 9.24543 52.0909 9.47704 49.8034L10.8956 35.7933C10.9804 34.9553 10.7091 34.1203 10.1479 33.4922L0.765367 22.9916C-0.766598 21.2771 0.120359 18.5473 2.36752 18.0607L16.1302 15.0804C16.9534 14.9022 17.6638 14.3861 18.0877 13.6583L25.175 1.4901Z";

function Stars({ filled }: { filled: number }) {
  return (
    <div className={s.stars}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={s.star}
          data-fb-star={n}
          data-on={n <= filled || undefined}
          style={{ "--i": n - 1 } as CSSProperties}
        >
          <svg viewBox="0 0 55.5346 53.1101" aria-hidden>
            <path d={STAR_PATH} />
          </svg>
          <b>{n}</b>
        </span>
      ))}
    </div>
  );
}

function CardHeading({ title }: { title: string }) {
  return (
    <header className={s.heading}>
      <h2>{title}</h2>
      <svg className={s.close} viewBox="0 0 12 12" aria-hidden>
        <path d="M4.58586 6.00009L0 10.5L1.5 12L6.00008 7.41431L10.5 12L12 10.5L7.41429 6.00009L12 1.5L10.5 0L6.00008 4.58588L1.5 0L0 1.5L4.58586 6.00009Z" />
      </svg>
    </header>
  );
}

type FeedbackProps = {
  segment: ScenarioId;
  stage: FeedbackStage;
  active: boolean;
  gone?: boolean;
};

/** Figma 8424:195696. На слайде отправки сразу рисуем заполненную форму без повторного входа. */
export function FeedbackCard({ segment, stage, active, gone }: FeedbackProps) {
  const { question, comment } = COPY[segment];
  const points = segment === "small";
  const sent = stage === "sent";
  const writing = stage === "comment" && active;
  const checkbox = useRef<HTMLSpanElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const [filled, setFilled] = useState(sent ? RATING : 0);
  const [fading, setFading] = useState(sent);
  const [open, setOpen] = useState(sent);
  const [checked, setChecked] = useState(sent && points);
  const [focused, setFocused] = useState(false);
  const [typed, setTyped] = useState(sent ? comment.length : 0);

  useEffect(() => {
    if (!writing) return;
    if (reducedMotion()) {
      const id = setTimeout(() => {
        setFilled(RATING);
        setFading(true);
        setOpen(true);
        setChecked(points);
        setTyped(comment.length);
      });
      return () => clearTimeout(id);
    }
    const abort = new AbortController();
    const typeComment = () => {
      setFocused(true);
      for (let i = 0; i < comment.length; i++) {
        timers.push(setTimeout(() => setTyped(i + 1), (points ? 220 : 0) + i * 28));
      }
    };
    const timers = [
      ...STAR_TIMES.map((time, i) => setTimeout(() => setFilled(i + 1), time)),
      setTimeout(() => setFading(true), FADE_AT),
      setTimeout(() => {
        setOpen(true);
        // Уводим стрелку из области, в которой появится текст.
        nudgeKeptCursor(52, 800);
      }, OPEN_AT),
      setTimeout(() => {
        if (!points) return typeComment();
        void playTapChain([
          { targets: () => checkbox.current ? [checkbox.current] : [], onPress: () => setChecked(true) },
          { targets: () => field.current ? [field.current] : [], onPress: typeComment },
        ], abort.signal);
      }, DETAILS_READY),
    ];
    return () => {
      abort.abort();
      timers.forEach(clearTimeout);
    };
  }, [writing, comment, points]);

  const commentValue = (
    <span className={s.commentValue} data-comment={comment}>
      <span>
        {comment.slice(0, typed)}
        {focused && typed < comment.length && <i className={s.caret} />}
      </span>
    </span>
  );

  return (
    <section
      className={s.card}
      aria-label="Оценка"
      aria-hidden={gone || undefined}
      data-segment={segment}
      data-stage={stage}
      data-open={open || undefined}
      data-gone={gone || undefined}
      data-cue-busy={(writing && typed < comment.length) || undefined}
    >
      <CardHeading title="Ваше мнение - это важно" />
      <div className={s.question} aria-hidden={fading}>
        <p>{question}</p>
      </div>
      <Stars filled={filled} />
      <div className={s.details} aria-hidden={!open}>
        <div className={s.body}>
          <div className={s.reasons}>
            <h3>Что вас разочаровало?</h3>
            <ul>
              {REASONS.map((reason) => (
                <li key={reason}>
                  <span
                    ref={points && reason === FEATURES ? checkbox : undefined}
                    className={s.checkbox}
                    role="checkbox"
                    aria-label={reason}
                    aria-readonly="true"
                    aria-checked={reason === FEATURES && checked}
                  >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M2.5 8.5 6 12 13.5 4" pathLength="1" />
                    </svg>
                  </span>
                  {reason}
                </li>
              ))}
            </ul>
          </div>
          <div className={s.more}>
            <p>Расскажите подробнее</p>
            <div className={s.comment} ref={field} data-fb-comment="">
              {!points && <span className={s.commentLabel}>Комментарий</span>}
              {points ? (
                <Grow className={s.commentGrow} appear={false} duration={240}>{commentValue}</Grow>
              ) : commentValue}
            </div>
            <span className={s.send} data-fb-send="">Отправить</span>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Финал отзыва (КСБ 7332:173009). На месте формы из шарика появляется приглашение в чат. */
export function FeedbackResult({ segment, active, onChat }: {
  segment: ScenarioId;
  active: boolean;
  onChat: () => void;
}) {
  const submitted = useLater(active, 60);
  const locked = useNavLocked();
  const { title, help, action } = COPY[segment];
  return (
    <>
      <FeedbackCard segment={segment} stage="sent" active={false} gone={submitted} />
      {submitted && (
        <section className={`${s.card} ${s.help}`} aria-label={title} data-segment={segment}>
          <CardHeading title={title} />
          <p>{help}</p>
          <div data-slide-action="">
            <button
              type="button"
              className={s.helpButton}
              data-help-chat=""
              disabled={!active}
              aria-disabled={locked}
              onClick={() => { if (!isNavLocked()) onChat(); }}
            >
              {action}
            </button>
          </div>
        </section>
      )}
    </>
  );
}
