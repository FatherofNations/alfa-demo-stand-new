"use client";

/* eslint-disable @next/next/no-img-element -- локальные SVG-иконки в нативных <img> */
import { useEffect, useState, type CSSProperties } from "react";
import type { SlideProps } from "@/scenarios";
import { Picture } from "@/components/Picture/Picture";
import { Entrance } from "@/components/motion/Entrance";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { HomeDashboard } from "@/slides/small/home/HomeDashboard";
import { asset } from "@/lib/basePath";
import s from "./FeedbackScreens.module.css";

/**
 * «Оставить отзыв» (Figma, секция «Оставить отзыв»: кадры 16 → 17 → 18).
 * Поверх главной у шарика Альфа-Интеллекта в левом нижнем углу:
 *  16 (6848:509142) — шарик «надувается», из него пружиной выезжает карточка «Ваше мнение – это важно»
 *     с пятью звёздами-цифрами; курсор нажимает тройку (tap в сценарии);
 *  17 (7050:139192) — звёзды 1…3 загораются по очереди;
 *  18 (7050:143548) — та же карточка морфится в подсказку «Благодарим за честность»: форма
 *     плавно меняет размер и фон, содержимое растворяется и подменяется (как лидерборд в «Фантехе»).
 * Движение — в духе iOS: пружины (linear()-кривые в CSS), масштаб от точки, где живёт шарик,
 * лёгкое размытие на входе/выходе и каскад содержимого.
 */

type Stage = "rate" | "stars" | "thanks";

const RATING = 3;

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
  return (
    <div className={s.page} data-stage={stage}>
      {/* под опросом — главная (после «На Главную»); на первом экране блоки мягко подъезжают */}
      {first ? (
        <Entrance>
          <HomeDashboard />
        </Entrance>
      ) : (
        <HomeDashboard />
      )}
      <div className={s.wash} data-in={first || undefined}>
        <Picture name="feedback/wash" className={s.washImg} />
      </div>
      {stage === "rate" && <RateCard filled={0} enter />}
      {stage === "stars" && <StarsStage active={active} />}
      {stage === "thanks" && <MorphThanks />}
      <Orb enter={first} />
    </div>
  );
}

/** Шарик Альфа-Интеллекта (Figma «Шарик», 149×149), наполовину за нижним краем */
function Orb({ enter }: { enter: boolean }) {
  return (
    <div className={s.orb} data-in={enter || undefined} aria-hidden>
      <img className={s.orbBg} src={asset("/svg/feedback/orb.svg")} alt="" draggable={false} />
      <img className={s.orbSparkles} src={asset("/svg/feedback/orb-sparkles.svg")} alt="" draggable={false} />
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

/** Карточка «Ваше мнение – это важно» (Figma «Уведомление», 393×256) */
function RateCard({ filled, enter }: { filled: number; enter?: boolean }) {
  return (
    <section className={s.card} data-in={enter || undefined} aria-label="Оценка">
      <RateContent filled={filled} />
    </section>
  );
}

function RateContent({ filled }: { filled: number }) {
  return (
    <>
      <h2 className={s.cardTitle}>Ваше мнение – это важно</h2>
      <img className={s.close} src={asset("/svg/feedback/cross.svg")} alt="" width={24} height={24} draggable={false} />
      <p className={s.cardText}>
        Поделитесь, насколько вы довольны обменом баллов на рубли. Ваши отзывы помогают нам улучшать удобство
        <br />и функциональность для вас
      </p>
      <Stars filled={filled} />
    </>
  );
}

/** 17: после нажатия на тройку звёзды загораются слева направо */
function StarsStage({ active }: { active: boolean }) {
  const filled = useSteps(active, [120, 230, 340]);
  return <RateCard filled={filled} />;
}

/**
 * 18: карточка оценки морфится в подсказку «Благодарим за честность» (Figma «Onboarding Tooltip», 374×226).
 * Одна и та же форма у шарика: размер 393×256 → 374×226, стекло → белый фон с тенью;
 * оценка со звёздами растворяется, ответ проявляется на её месте.
 */
function MorphThanks() {
  return (
    <section className={s.morph} aria-label="Ответ Альфа-Интеллекта">
      <div className={s.morphGlass} />
      <div className={s.morphWhite}>
        <img className={s.thanksGlow} src={asset("/svg/feedback/tooltip-glow.svg")} alt="" draggable={false} />
      </div>
      <div className={s.morphFrom} aria-hidden>
        <RateContent filled={RATING} />
      </div>
      <div className={s.morphTo}>
        <h2 className={s.thanksTitle}>Благодарим за честность</h2>
        <p className={s.thanksText}>
          Понимаю, что время — ценный ресурс.
          <br />
          Если описанная проблема мешает работе прямо сейчас, я могу подсказать быстрое решение или альтернативный
          способ
        </p>
      </div>
    </section>
  );
}

export const FeedbackRate = ({ active }: SlideProps) => <Screen stage="rate" active={active} />;
export const FeedbackStars = ({ active }: SlideProps) => <Screen stage="stars" active={active} />;
export const FeedbackThanks = ({ active }: SlideProps) => <Screen stage="thanks" active={active} />;
