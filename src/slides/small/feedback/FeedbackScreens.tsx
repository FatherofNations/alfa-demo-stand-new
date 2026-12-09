"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SlideProps } from "@/scenarios";
import { Picture } from "@/components/Picture/Picture";
import { Entrance } from "@/components/motion/Entrance";
import { Grow } from "@/components/motion/Grow";
import { reducedMotion, scaleOf } from "@/components/motion/reducedMotion";
import chat from "@/components/assistant/AssistantChat.module.css";
import { HomeDashboard } from "@/slides/small/home/HomeDashboard";
import {
  Answer,
  AnswerFooter,
  Card,
  Head,
  Notice,
  ReplyActions,
  Stars,
  StarsBubble,
  UserLine,
} from "./FeedbackCard";
import card from "./FeedbackCard.module.css";
import s from "./FeedbackScreens.module.css";

/**
 * «Оставить отзыв». Одна карточка опроса поверх главной (после «На Главную»), каждый слайд
 * начинается с конечного состояния предыдущего и доигрывает своё:
 *  6 — карточка поднимается из-под нижней плашки, звёзды загораются по одной (3 из 5, Figma 6848:509142);
 *  7 — звёзды перелетают в «пузырь» ответа, карточка вырастает вверх: второй вопрос и поле ввода;
 *  8 — в поле печатается ответ;
 *  9 — ответ уходит пузырём в ленту, ассистент «печатает» и отвечает, внизу — «Помогло / Не помогло».
 * Рост карточки — Grow: каждый новый блок раскрывается по высоте, карточка прижата к низу.
 */

type Stage = 6 | 7 | 8 | 9;

const REPLY = "Не смог найти в выписке операции по депозитному счету";
const RATING = 3;

/** Позиция звёзд на экране 7 (в координатах страницы) — откуда они летят на экране 8 */
let starsFrom: { x: number; y: number; w: number } | null = null;

/** Таймлайн: номер шага растёт по таймерам, пока слайд активен */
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
  return (
    <div className={s.page}>
      {/* под опросом — главная: на прошлом слайде нажали «На Главную» (Figma 6848:509142);
          на первом экране отзыва блоки главной мягко подъезжают */}
      {stage === 6 ? (
        <Entrance>
          <HomeDashboard />
        </Entrance>
      ) : (
        <HomeDashboard />
      )}
      <div className={s.wash} data-in={stage === 6 || undefined}>
        <Picture name="feedback/wash" className={s.washImg} />
      </div>
      {stage === 6 && <Rate active={active} />}
      {stage === 7 && <Details active={active} />}
      {stage === 8 && <Typing active={active} />}
      {stage === 9 && <Reply active={active} />}
    </div>
  );
}

const Question = ({ className }: { className?: string }) => (
  <Notice
    icon="sparkles"
    title="Насколько легко вам было сформировать выписку в интернет-банке?"
    text="Ваше мнение — это важно"
    closable
    className={className}
  />
);

const FollowUp = () => (
  <Notice
    icon="hand"
    title="Расскажите подробнее, что пошло не так"
    text="Поможем в чате Альфа-Интеллекта. Если нужен звонок — менеджер перезвонит"
  />
);

/* ---------- 6: появление и оценка ---------- */

function Rate({ active }: { active: boolean }) {
  // шаги 1…3 — загорается звезда № шага
  const filled = useSteps(active, [1750, 1920, 2090]);
  const stars = useRef<HTMLDivElement>(null);

  // запоминаем, где стоят звёзды, — для перелёта на экране 8
  useLayoutEffect(() => {
    const el = stars.current;
    if (!el) return;
    const remember = () => {
      const page = el.closest(`.${s.page}`) as HTMLElement;
      const k = scaleOf(page);
      const a = el.getBoundingClientRect();
      const p = page.getBoundingClientRect();
      starsFrom = { x: (a.left - p.left) / k, y: (a.top - p.top) / k, w: a.width / k };
    };
    // после подъёма карточки
    const id = setTimeout(remember, 1700);
    return () => {
      clearTimeout(id);
      remember();
    };
  }, []);

  return (
    <Card className={s.rise}>
      <Head>
        <Notice
          icon="sparkles"
          title="Насколько легко вам было сформировать выписку в интернет-банке?"
          text="Ваше мнение — это важно"
          closable
          className={card.initialNotice}
        />
      </Head>
      <div ref={stars} className={s.rateStars} data-n={filled}>
        <Stars filled={filled} className={card.initialStars} />
      </div>
    </Card>
  );
}

/* ---------- 7: звёзды уходят в ответ, второй вопрос ---------- */

function Details({ active }: { active: boolean }) {
  // 1 — звёзды в пузырь; 2 — второй вопрос; 3 — поле ввода
  const step = useSteps(active, [480, 980, 1230]);
  return (
    <Card>
      <Head className={step >= 3 ? card.replyHead : undefined}>
        {/* начинаем с отступа экрана 7 (8px) и плавно уводим к 16px — текст не прыгает */}
        <Question className={step < 1 ? `${card.initialNotice} ${s.question}` : s.question} />
        {step >= 1 && (
          <Grow duration={600}>
            <FlyingStars />
          </Grow>
        )}
        {step >= 2 && (
          <Grow duration={560}>
            <div className={s.fadeUp}>
              <FollowUp />
            </div>
          </Grow>
        )}
      </Head>
      {/* строка звёзд экрана 7 схлопывается, пока звёзды улетают */}
      {step < 1 ? <Stars filled={RATING} className={card.initialStars} /> : <div className={s.collapse} />}
      {step >= 3 && (
        <Grow duration={560}>
          <div className={s.fadeUp}>
            <Input value="" />
          </div>
        </Grow>
      )}
    </Card>
  );
}

/**
 * Звёзды в пузыре; при появлении летят с места звёзд экрана 7. Пока карточка растёт, цель
 * едет — поэтому смещение пересчитываем каждый кадр от живого положения.
 */
function FlyingStars() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const wrap = ref.current;
    const el = wrap?.querySelector<HTMLElement>("[data-fb='stars']");
    const from = starsFrom;
    if (!wrap || !el || !from || reducedMotion()) return;
    const page = wrap.closest(`.${s.page}`) as HTMLElement;
    const bubble = wrap.querySelector<HTMLElement>(`.${card.bubble}`);
    const DUR = 680;
    const ease = (t: number) => 1 - Math.pow(1 - t, 4);
    const t0 = performance.now();
    el.style.transformOrigin = "0 0";
    el.style.position = "relative";
    el.style.zIndex = "1";
    let raf = 0;
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / DUR);
      const e = ease(t);
      // живое положение цели (без нашего transform): карточка в это время растёт
      el.style.transform = "";
      const k = scaleOf(page);
      const a = el.getBoundingClientRect();
      const p = page.getBoundingClientRect();
      const x = (a.left - p.left) / k;
      const y = (a.top - p.top) / k;
      const sc = from.w / (a.width / k);
      const scale = 1 + (sc - 1) * (1 - e);
      el.style.transform = `translate(${(from.x - x) * (1 - e)}px, ${(from.y - y) * (1 - e)}px) scale(${scale})`;
      if (bubble) bubble.style.backgroundColor = `rgba(38, 55, 88, ${0.06 * Math.min(1, t * 1.6)})`;
      if (t < 1) raf = requestAnimationFrame(frame);
      else reset();
    };
    const reset = () => {
      el.style.transform = "";
      el.style.zIndex = "";
      if (bubble) bubble.style.backgroundColor = "";
    };
    frame(t0);
    return () => {
      cancelAnimationFrame(raf);
      reset();
    };
  }, []);
  return (
    <div ref={ref}>
      <StarsBubble filled={RATING} />
    </div>
  );
}

/* ---------- 8: печатаем ответ ---------- */

function Typing({ active }: { active: boolean }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!active) return;
    if (reducedMotion()) {
      const id = setTimeout(() => setN(REPLY.length));
      return () => clearTimeout(id);
    }
    let i = 0;
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      i += 1;
      setN(i);
      // живой ритм: пробелы чуть дольше, иногда пауза
      const ch = REPLY[i - 1];
      if (i < REPLY.length) id = setTimeout(tick, ch === " " ? 75 : 38 + ((i * 37) % 23));
    };
    id = setTimeout(tick, 500);
    return () => clearTimeout(id);
  }, [active]);
  return (
    <Card>
      <Head className={card.replyHead}>
        <Question />
        <StarsBubble filled={RATING} />
        <FollowUp />
      </Head>
      <Input value={REPLY.slice(0, n)} caret={n < REPLY.length} />
    </Card>
  );
}

function Input({ value, caret, className }: { value: string; caret?: boolean; className?: string }) {
  return (
    <div className={`${card.replyInput} ${className ?? ""}`} data-fb="input">
      <div className={card.inputRow}>
        <div className={`${card.inputText} ${value ? "" : card.placeholder}`} data-fb="input-text">
          {value || "Расскажите, что повлияло на оценку"}
          {caret && <i className={s.caret} />}
        </div>
      </div>
      <ReplyActions />
    </div>
  );
}

/* ---------- 9: отправка и ответ ассистента ---------- */

function Reply({ active }: { active: boolean }) {
  // 1 — отправили: текст уходит из поля, появляется пузырь; 2 — «печатает»;
  // 3 — ответ; 4 — кнопки «Помогло / Не помогло»
  const step = useSteps(active, [480, 1130, 2280, 2880]);
  return (
    <Card>
      <Head>
        <Notice
          icon="sparkles"
          title="Насколько легко вам было сформировать выписку в интернет-банке?"
          text="Ваше мнение — это важно"
          closable
          className={card.answeredNotice}
        />
        <StarsBubble filled={RATING} />
        <Notice
          icon="hand"
          title="Расскажите подробнее, что пошло не так"
          text="Поможем в чате Альфа-Интеллекта. Если нужен звонок — менеджер перезвонит"
          className={card.answeredFollowup}
        />
        {step >= 1 && (
          <Grow duration={520}>
            <UserLine className={s.sent}>{REPLY}</UserLine>
          </Grow>
        )}
        {step >= 2 && (
          <Grow duration={640}>
            {step < 3 ? (
              <div className={s.thinking}>
                <div className={chat.typing}>
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            ) : (
              <Answer title="Спасибо, что поделились!" className={s.answer}>
                <p className={card.answerIntro}>
                  Понимаю, как неприятно, когда нужные операции не попадают в выписку. Скорее всего причина
                  <br />в фильтрах — не выбран депозитный счёт или период не охватывает нужные даты
                </p>
                <p>Что сделать:</p>
                <ul>
                  <li>Откройте раздел «Выписка» → Исполненные операции</li>
                  <li>В строке фильтров выберите «Счёт» и укажите ваш депозитный счёт</li>
                  <li>Установите период, включающий даты интересующих операций</li>
                  <li>Нажмите «Скачать выписку» и проверьте полученный файл</li>
                </ul>
              </Answer>
            )}
          </Grow>
        )}
      </Head>
      {/* низ карточки: поле с отправленным текстом → кнопки оценки ответа */}
      <Grow duration={480} appear={false}>
        {step < 1 ? (
          <Input value={REPLY} />
        ) : step < 4 ? (
          <Input value="" className={s.sending} />
        ) : (
          <AnswerFooter className={`${card.answeredFooter} ${s.fadeUp}`} />
        )}
      </Grow>
    </Card>
  );
}

export const FeedbackRate = ({ active }: SlideProps) => <Screen stage={6} active={active} />;
export const FeedbackDetails = ({ active }: SlideProps) => <Screen stage={7} active={active} />;
export const FeedbackTyping = ({ active }: SlideProps) => <Screen stage={8} active={active} />;
export const FeedbackReply = ({ active }: SlideProps) => <Screen stage={9} active={active} />;
