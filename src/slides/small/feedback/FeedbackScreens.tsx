"use client";

/* eslint-disable @next/next/no-img-element -- локальные SVG-иконки в нативных <img> */
import { useEffect, useState, type CSSProperties } from "react";
import type { SlideProps } from "@/scenarios";
import { Picture } from "@/components/Picture/Picture";
import { Entrance } from "@/components/motion/Entrance";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { nudgeKeptCursor } from "@/components/TapCue/tapCue";
import { HOME_SALARY, HomeDashboard } from "@/slides/small/home/HomeDashboard";
import { AFTER_EXCHANGE } from "../benefits/exchange";
import { LiveAssistant } from "@/components/AssistantCharacter/LiveAssistant";
import { asset } from "@/lib/basePath";
import s from "./FeedbackScreens.module.css";

/**
 * «Оставить отзыв» (Figma, секция 7417:223619: кадры 16 → 17 → 18 → 19).
 * Поверх главной у шарика Альфа-Интеллекта в левом нижнем углу:
 *  16 (6848:509142) — шарик «надувается», из него пружиной выезжает карточка «Ваше мнение – это важно»
 *     с пятью звёздами-цифрами; курсор нажимает тройку (tap в сценарии);
 *  17 (7050:139192) — звёзды 1…3 загораются по очереди;
 *  18 (7050:143548) — карточка растёт вверх: «Расскажите подробнее», комментарий набирается, «Отправить»;
 *  19 (6854:661745) — карточка складывается обратно в шарик, шарик уходит за край, на главной
 *     приходит уведомление о зарплате.
 * Движение — в духе iOS: пружины (linear()-кривые в CSS), масштаб от точки, где живёт шарик,
 * лёгкое размытие на входе/выходе и каскад содержимого.
 */

type Stage = "rate" | "comment" | "sent";

const RATING = 3;
// «на рубли» — принудительно на второй строке, без висячего предлога
const COMMENT = "Не сразу поняла, как обменять баллы\nна рубли";

/** Звёзды по очереди, затем карточка растёт, затем комментарий набирается по буквам */
const STAR_TIMES = [120, 230, 340];
const GROW_AT = 630;
const TYPE_FROM = 1260;
const TYPE_STEP = 28;
const COMMENT_TIMES = [...STAR_TIMES, GROW_AT, ...Array.from(COMMENT, (_, i) => TYPE_FROM + i * TYPE_STEP)];

/** Шаги по таймерам, пока слайд активен; при reduced motion — сразу последний */
function useSteps(active: boolean, times: number[]) {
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

function Screen({ stage, active }: { stage: Stage; active: boolean }) {
  const first = stage === "rate";
  const sent = stage === "sent";
  // «Отправить» нажат — карточка уходит в шарик сразу после входа на слайд
  const gone = useSteps(sent && active, [60]) > 0;
  const home = <HomeDashboard notice={HOME_SALARY} balance={AFTER_EXCHANGE} />;
  return (
    <div className={s.page} data-stage={stage}>
      {/* под опросом — главная уже с уведомлением о зарплате (подводка к следующей главе):
          после отправки курсор нажимает его; на первом экране блоки мягко подъезжают */}
      {first ? <Entrance>{home}</Entrance> : home}
      <div className={s.wash} data-in={first || undefined} data-gone={gone || undefined}>
        <Picture name="feedback/wash" className={s.washImg} />
      </div>
      <FeedbackCard stage={stage} active={active} gone={gone} />
      <Orb enter={first} gone={gone} />
    </div>
  );
}

/**
 * Шарик Альфа-Интеллекта (Figma «Шарик», 149×149), наполовину за нижним краем — тот же живой
 * шарик с глазами, что в первом входе; смотрит вверх-вправо, на карточку отзыва
 */
function Orb({ enter, gone }: { enter: boolean; gone: boolean }) {
  return (
    <div className={s.orb} data-in={enter || undefined} data-gone={gone || undefined} aria-hidden>
      <LiveAssistant className={s.orbLive} gaze={[14, -10]} />
    </div>
  );
}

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

/** Карточка «Ваше мнение – это важно» (Figma «Уведомление», 393×256 → 393×462 с комментарием) */
function FeedbackCard({ stage, active, gone }: { stage: Stage; active: boolean; gone: boolean }) {
  const step = useSteps(stage === "comment" && active, COMMENT_TIMES);
  // Вместе с ростом карточки освобождаем место для текста комментария.
  useEffect(() => {
    if (stage !== "comment" || !active || reducedMotion()) return;
    const id = setTimeout(() => nudgeKeptCursor(52, 800), GROW_AT);
    return () => clearTimeout(id);
  }, [stage, active]);
  const done = stage === "sent";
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
      <p className={s.cardText} aria-hidden={open || undefined}>
        Поделитесь, насколько вы довольны обменом баллов на рубли. Ваши отзывы помогают нам улучшать удобство
        <br />и функциональность для вас
      </p>
      <p className={s.cardText} data-swap="" aria-hidden={!open || undefined}>
        Поделитесь, насколько вы довольны сервисом. Ваши отзывы помогают нам улучшать удобство, функциональность
        и безопасность для вас
      </p>
      <Stars filled={filled} />
      <div className={s.more} aria-hidden={!open || undefined}>
        <p className={s.moreTitle}>Расскажите подробнее</p>
        {/* пока комментарий набирается, плеер не жмёт «Отправить» сам (см. SlideViewport) */}
        <div className={s.comment} data-cue-busy={(stage === "comment" && active && typed < COMMENT.length) || undefined}>
          <span className={s.commentLabel}>Комментарий</span>
          <span className={s.commentValue}>
            {COMMENT.slice(0, typed)}
            {!done && typed > 0 && typed < COMMENT.length && <i className={s.caret} />}
          </span>
        </div>
        <span className={s.send} data-fb-send="">
          Отправить
        </span>
      </div>
    </section>
  );
}

export const FeedbackRate = ({ active }: SlideProps) => <Screen stage="rate" active={active} />;
export const FeedbackComment = ({ active }: SlideProps) => <Screen stage="comment" active={active} />;
export const FeedbackSent = ({ active }: SlideProps) => <Screen stage="sent" active={active} />;
