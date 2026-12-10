"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Picture } from "@/components/Picture/Picture";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { asset } from "@/lib/basePath";
import type { SlideProps } from "@/scenarios";
import {
  createIntroTimeline, PASSWORD, PERSONA, SMS, WORD,
} from "./introSceneTimeline";
import onboarding from "./Onboarding.module.css";
import styles from "./IntroScene.module.css";

const photos = [
  { id: "entrepreneur", title: "Предприниматель", description: <>Лёгкий интерфейс<br />для ведения бизнеса</> },
  { id: "accountant", title: "Бухгалтер", description: <>Продвинутый интерфейс<br />для работы с финансами</> },
] as const;

function Icon({ path, className, track }: { path: string; className: string; track?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={asset(path)} className={className} data-track={track} alt="" draggable={false} />;
}

function Chrome() {
  return (
    <header className={styles.header}>
      <span className={styles.bank} role="img" aria-label="Альфа-Банк">
        <Icon path="/svg/assistant/hdr-logo-a.svg" className={styles.bankLogo} />
      </span>
      <span data-track="help">Помощь</span>
    </header>
  );
}

function LetterTitle({ children, className, from, until }: {
  children: string; className: string; from: number; until: number;
}) {
  return (
    <h1 className={className} aria-label={children} data-track="letter-title" data-out={until}>
      {Array.from(children, (letter, index) => (
        <span key={index} aria-hidden="true" data-in={from + index * 0.023} data-speed="0.36">
          {letter}
        </span>
      ))}
    </h1>
  );
}

function Progress() {
  return (
    <div className={styles.progress} data-in={10.55} data-out={79.1}>
      <div className={styles.progressBar} aria-hidden="true">
        <span className={styles.progressStripes} data-track="progress-stripes" />
        <span className={styles.progressFill} data-track="progress-fill" />
      </div>
      {[
        { label: "Код подтверждения", from: 10.65, until: 20.45 },
        { label: "Установите пароль", from: 20.55, until: 39.45 },
        { label: "Кодовое слово", from: 39.55, until: 66.4 },
        { label: "Роль в банке", from: 67.42, until: 79.1 },
      ].map(({ label, from, until }) => (
        <span className={styles.progressLabel} key={label} data-in={from} data-out={until}>{label}</span>
      ))}
    </div>
  );
}

function Bubble({ at, own, children, celebration }: {
  at: number; own?: boolean; children: ReactNode; celebration?: boolean;
}) {
  return (
    <p className={own ? styles.own : styles.bubble} data-in={at}>
      {children}
      {celebration && <Confetti at={at + 0.16} />}
    </p>
  );
}

const confettiColors = ["#f888ac", "#c293ef", "#f7de8c", "#8ddcd7", "#759df2"];

function Confetti({ at }: { at: number }) {
  return (
    <span className={styles.confetti} aria-hidden="true" data-burst={at}>
      {Array.from({ length: 28 }, (_, index) => (
        <i key={index} style={{ backgroundColor: confettiColors[index % confettiColors.length] }} />
      ))}
    </span>
  );
}

function Step({ className, title, from, until, track, children }: {
  className: string; title: string; from: number; until: number; track?: string; children: ReactNode;
}) {
  return (
    <section className={`${styles.step} ${className}`} aria-label={title} data-out={until} data-track={track}>
      <div className={styles.messages}>
        <h1 data-in={from}><span>—</span>{title}</h1>
        {children}
      </div>
    </section>
  );
}

function Skeleton({ from, until, className }: { from: number; until: number; className?: string }) {
  return (
    <div className={`${styles.skeleton} ${className ?? ""}`} data-in={from} data-out={until} aria-hidden="true">
      <div className={styles.panel}><span /></div>
    </div>
  );
}

function typedAt(time: number, marks: readonly number[]) {
  return marks.filter((mark) => time >= mark).length;
}

function SmsForm({ time }: { time: number }) {
  const count = typedAt(time, SMS.digits);
  const retry = Math.max(0, 60 - Math.max(0, Math.floor(time - SMS.countdown)));
  return (
    <div className={styles.composer} data-in={SMS.form} data-out={20.02}>
      <div className={`${styles.panel} ${styles.smsPanel}`}>
        <div className={styles.code} data-valid={time >= SMS.valid} data-pending={count === 6 && time < SMS.valid} aria-label="Код из шести цифр">
          {SMS.digits.map((mark, index) => (
            <span className={styles.digit} key={mark}>
              {index < count ? "0" : ""}
              <i className={styles.caret} data-caret hidden={time < SMS.focus || index !== count} />
            </span>
          ))}
        </div>
        <div className={styles.smsFooter}>
          <span>Запросить повторно 00:{retry}</span>
          <span className={styles.smsHelp}>Не приходит код?</span>
        </div>
      </div>
    </div>
  );
}

function PasswordField({ label, count, focused }: { label: string; count: number; focused: boolean }) {
  return (
    <div className={styles.field} data-floated={count > 0 || focused}>
      <span className={styles.fieldLabel}>{label}</span>
      <div className={styles.fieldValue}>
        {"•".repeat(count)}
        <i className={styles.caret} data-caret hidden={!focused} />
      </div>
      <Icon path="/svg/ksb/eye-off.svg" className={styles.eyeIcon} />
    </div>
  );
}

const passwordRequirements = [
  { title: "Цифра", done: 27.42 },
  { title: "Символ !_,.-@#$%^&", done: 28.94 },
  { title: "От 12 символов", done: 29.32 },
  { title: "Английская буква", done: 27.36 },
];

const wordRequirements = [
  { title: "Цифра", done: 45.96 },
  { title: "От 5 до 35 символов", done: 44.78 },
  { title: "Русские буквы", done: 43.84 },
];

function Requirements({ time, items, pending }: {
  time: number; items: typeof passwordRequirements; pending: boolean;
}) {
  return (
    <div className={styles.actions}>
      <ul className={styles.requirements}>
        {items.map(({ title, done }) => (
          <li key={title} data-valid={time >= done}>
            <span className={styles.check} aria-hidden="true">✓</span>{title}
          </li>
        ))}
      </ul>
      <button type="button" className={styles.submit} tabIndex={-1} aria-label={pending ? "Сохраняю" : "Отправить"}>
        <svg viewBox="0 0 24 24" className={styles.submitArrow} aria-hidden="true" data-hidden={pending}>
          <path d="M4 17v-2a4 4 0 0 1 4-4h11m-5-5 5 5-5 5" />
        </svg>
        <span className={styles.spinner} data-spinner hidden={!pending} />
      </button>
    </div>
  );
}

function PasswordForm({ time }: { time: number }) {
  const pending = time >= PASSWORD.submit;
  return (
    <div className={styles.composer} data-in={PASSWORD.form} data-out={38.54}>
      <div className={styles.panel} data-in={23.02} data-pending={pending}>
        <PasswordField label="Временный пароль" count={typedAt(time, PASSWORD.temporary)} focused={time >= 24.79 && time < 26.95} />
      </div>
      <div className={styles.panel} data-pending={pending}>
        <div className={styles.fieldRow}>
          <PasswordField label="Новый пароль" count={typedAt(time, PASSWORD.new)} focused={time >= 26.95 && time < 29.93} />
          <PasswordField label="Повторите новый пароль" count={typedAt(time, PASSWORD.repeat)} focused={time >= 29.93 && !pending} />
        </div>
        <Requirements time={time} pending={pending} items={passwordRequirements} />
      </div>
    </div>
  );
}

function WordForm({ time }: { time: number }) {
  const pending = time >= WORD.submit;
  return (
    <div className={styles.composer} data-in={WORD.form} data-out={66.4}>
      <div className={styles.panel} data-pending={pending}>
        <PasswordField label="Кодовое слово" count={typedAt(time, WORD.letters)} focused={time >= 42.64 && !pending} />
        <Requirements time={time} pending={pending} items={wordRequirements} />
      </div>
    </div>
  );
}

function PersonaCards() {
  return (
    <div className={`${styles.composer} ${styles.cards}`} data-in={69.26} data-out={78.42}>
      {photos.map(({ id, title, description }) => (
        <article className={`${onboarding.card} ${styles.card}`} key={id}>
          <div className={styles.cardContent} data-in={71.02} data-speed="0.76">
            <Picture name={`onboarding/intro-${id}`} className={`${onboarding.portrait} ${styles[id]}`} />
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          {id === "entrepreneur" && (
            <>
              <div className={styles.choice} data-in={74.55} data-out={PERSONA.select}>
                <button className={styles.choose} data-track="choose" tabIndex={-1} type="button">Выбрать</button>
              </div>
              <span className={styles.selected} data-in={75.83} aria-label="Выбрано">✓</span>
            </>
          )}
        </article>
      ))}
      <span className={styles.cursorAnchor} data-track="cursor-anchor" aria-hidden="true" />
    </div>
  );
}

function Dialogue({ time }: { time: number }) {
  return (
    <>
      <Progress />
      <Step className={styles.smsStep} title="Введите код" from={11.69} until={19.82}>
        <Bubble at={13.54}>Отправил код в сообщении на +7 ··· ··· 82-31</Bubble>
        <Bubble at={SMS.sent} own>000000</Bubble>
        <Bubble at={18.72} celebration>Отлично, код подходит</Bubble>
      </Step>
      <Skeleton from={12.25} until={13.47} className={styles.smsSkeleton} />
      <SmsForm time={time} />

      <Step className={styles.passwordStep} title="Установите пароль" from={21.48} until={38.38}>
        <Bubble at={23}>Вы вошли с временным паролем, для безопасности необходимо<br />
          создать новый, я помогу сделать его надёжным</Bubble>
        <Bubble at={33.36} own>Временный пароль •••••••••••••••<br />Новый пароль •••••••••••••••</Bubble>
        <Bubble at={36.64} celebration>Принято, спасибо</Bubble>
      </Step>
      <Skeleton from={20.43} until={22.97} />
      <PasswordForm time={time} />

      <Step className={styles.wordStep} track="word-step" title="Установите кодовое слово" from={40.28} until={66.39}>
        <Bubble at={40.97}>Лучше не писать фамилию или другие<br />
          персональные данные, а вот имя котика вполне подойдёт</Bubble>
        <span className={styles.details} data-in={41.21}>Подробнее</span>
        <Bubble at={47.39} own>Мое кодовое слово *******</Bubble>
        <Bubble at={50.67} celebration>Супер, сохранил</Bubble>
      </Step>
      <Skeleton from={38.94} until={41.04} />
      <WordForm time={time} />

      <Step className={styles.personaStep} title="Выберите вид главной" from={67.89} until={78.38}>
        <Bubble at={69.74}>Меняется только набор виджетов — остальные<br />
          возможности банка будут доступны как обычно</Bubble>
        <Bubble at={70.46}>Вид главной можно изменить в любой<br />
          момент на главной странице</Bubble>
        <Bubble at={PERSONA.select} own>Я — предприниматель</Bubble>
        <Bubble at={76.18} celebration>Отличный выбор</Bubble>
      </Step>
      <PersonaCards />
    </>
  );
}

function IntroPlayback({ onDone }: Pick<SlideProps, "onDone">) {
  const stage = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  const [time, setTime] = useState(0);

  useLayoutEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useLayoutEffect(() => {
    if (!stage.current) return;
    return createIntroTimeline(stage.current, reducedMotion(), setTime, () => done.current());
  }, []);

  return (
    <div ref={stage} className={styles.stage} data-intro-scene>
      <div className={styles.mesh} data-track="mesh" aria-hidden="true">
        <div className={styles.meshWash} data-track="wash" />
        <div className={styles.meshLavender} data-track="lavender" />
        <div className={styles.meshRed} data-track="red" />
      </div>
      <div className={styles.chatBackdrop} data-track="chat-backdrop" aria-hidden="true">
        <Picture name="onboarding/bg-persona" className={styles.backdropImage} priority />
      </div>
      <div className={styles.setupBackdrop} data-track="setup-backdrop" aria-hidden="true">
        <Picture name="onboarding/bg-setup" className={styles.backdropImage} priority />
      </div>
      <div className={styles.orb} data-track="orb" aria-hidden="true">
        <div className={styles.orbSurface} data-track="orb-surface" />
        <div className={styles.orbGlass} data-track="orb-glass">
          <Picture name="onboarding/assistant-orb" className={styles.glassImage} priority />
        </div>
        <Icon path="/svg/assistant/hdr-logo-a.svg" className={styles.orbLogo} track="orb-logo" />
        <div className={styles.orbEyes} data-track="eyes">
          <div className={styles.eyeShapes} data-eye-shapes>
            <span className={styles.roundEyes} data-round-eyes />
          </div>
        </div>
        <span className={styles.orbUnderline} data-track="underline" />
      </div>

      <LetterTitle className={styles.welcome} from={5.43} until={6.57}>— Добро пожаловать, Олег</LetterTitle>
      <LetterTitle className={styles.identity} from={6.71} until={8.45}>Я — Альфа-Интеллект</LetterTitle>
      <Dialogue time={time} />
      <div className={styles.flash} data-track="flash" aria-hidden="true" />
      <Chrome />
      <LetterTitle className={styles.setupTitle} from={80.45} until={81.7}>Настраиваю главный экран...</LetterTitle>
      <LetterTitle className={styles.setupTitle} from={81.88} until={84.36}>Готовлю приятные бонусы...</LetterTitle>
    </div>
  );
}

export function IntroScene({ active, onDone }: SlideProps) {
  return active ? <IntroPlayback onDone={onDone} /> : null;
}
