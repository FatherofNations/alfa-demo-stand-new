"use client";

import { demoUser } from "@/lib/demoUser";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { ASSISTANT_SURFACE, AssistantFace, AssistantSurface } from "@/components/AssistantCharacter/AssistantCharacter";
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
    <div className={styles.progress} data-in={10.55} data-out={29.67}>
      <div className={styles.progressBar} aria-hidden="true">
        <span className={styles.progressStripes} data-track="progress-stripes" />
        <span className={styles.progressFill} data-track="progress-fill" />
      </div>
      {[
        { label: "Код подтверждения", from: 10.65, until: 15.79 },
        { label: "Установите пароль", from: 15.89, until: 20.19 },
        { label: "Кодовое слово", from: 20.29, until: 23.64 },
        { label: "Роль в банке", from: 23.76, until: 29.67 },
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
    // своё сообщение «уходит в чат» из формы снизу — поднимается выше обычного
    <p className={own ? styles.own : styles.bubble} data-in={at} data-rise={own ? 44 : undefined}>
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

/**
 * Заголовок шагов — один элемент на все шаги: прежний текст стирается по буквам, новый
 * печатается на его месте, а сам заголовок плавно переезжает к новому шагу (data-track
 * "step-title"). Тайминги — STEP_TITLES.
 */
const STEP_TITLES = [
  { title: "Введите код", from: 11.69, until: 15.88 },
  { title: "Установите пароль", from: 16.52, until: 20.2 },
  { title: "Установите кодовое слово", from: 20.9, until: 23.5 },
  { title: "Выберите вид главной", from: 23.95, until: 28.96 },
] as const;

function StepTitle() {
  const first = STEP_TITLES[0];
  const last = STEP_TITLES[STEP_TITLES.length - 1];
  return (
    <div className={styles.stepTitle} data-track="step-title">
      <span className={styles.stepDash} aria-hidden="true" data-in={first.from} data-out={last.until}>—</span>
      {STEP_TITLES.map(({ title, from, until }) => (
        <h1 key={title} className={styles.stepTitleText} aria-label={title} data-track="letter-title">
          {Array.from(title, (letter, index) => (
            <span
              key={index}
              aria-hidden="true"
              data-in={from + index * 0.022}
              data-out={until + index * 0.01}
              data-speed="0.34"
              data-exit="0.26"
            >
              {letter}
            </span>
          ))}
        </h1>
      ))}
    </div>
  );
}

function Step({ className, title, until, track, children }: {
  className: string; title: string; until: number; track?: string; children: ReactNode;
}) {
  return (
    <section className={`${styles.step} ${className}`} aria-label={title} data-out={until} data-track={track}>
      <div className={styles.messages}>
        {/* место под общий заголовок (StepTitle) — сообщения встают под ним */}
        <div className={styles.titleSpace} aria-hidden="true" />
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

const SMS_CODE = "000000";

function SmsForm() {
  return (
    <div className={styles.composer} data-in={SMS.form} data-out={SMS.hide} data-speed="0.18">
      <div className={`${styles.panel} ${styles.smsPanel}`}>
        <div className={styles.code} aria-label="Код из шести цифр">
          {Array.from(SMS_CODE, (digit, index) => (
            <span className={styles.digit} key={index} data-focus={SMS.fill}>
              <span className={styles.digitValue} data-in={SMS.fill} data-paste>{digit}</span>
            </span>
          ))}
        </div>
        <div className={styles.smsFooter}>
          <span>Запросить повторно 00:58</span>
          <span className={styles.smsHelp}>Не приходит код?</span>
        </div>
      </div>
    </div>
  );
}

function PasswordField({ label, length, fill }: { label: string; length: number; fill: number }) {
  return (
    <div className={styles.field} data-focus={fill}>
      <span className={styles.fieldLabel}>{label}</span>
      <div className={styles.fieldValue} data-in={fill} data-paste>{"•".repeat(length)}</div>
      <Icon path="/svg/ksb/eye-off.svg" className={styles.eyeIcon} />
    </div>
  );
}

const passwordRequirements = ["Цифра", "Символ !_,.-@#$%^&", "От 12 символов", "Английская буква"];
const wordRequirements = ["Цифра", "От 5 до 35 символов", "Русские буквы"];

function Requirements({ items, fill, submit }: { items: string[]; fill: number; submit: number }) {
  return (
    <div className={styles.actions}>
      <ul className={styles.requirements}>
        {items.map((title) => (
          <li key={title}>
            <span className={styles.check} data-in={fill} data-fade aria-hidden="true">✓</span>{title}
          </li>
        ))}
      </ul>
      <span className={styles.submit} data-press={submit}>
        <svg viewBox="0 0 24 24" className={styles.submitIcon} role="img" aria-label="Отправить" data-out={submit} data-fade>
          <path d="M4 17v-2a4 4 0 0 1 4-4h11m-5-5 5 5-5 5" />
        </svg>
        <svg viewBox="0 0 24 24" className={styles.submitIcon} role="img" aria-label="Отправлено" data-in={submit} data-fade>
          <path d="m5 12 4 4L19 6" />
        </svg>
      </span>
    </div>
  );
}

function PasswordForm() {
  return (
    <div className={styles.composer} data-in={PASSWORD.form} data-out={PASSWORD.hide} data-speed="0.18">
      <div className={styles.panel}>
        <PasswordField label="Временный пароль" length={8} fill={PASSWORD.temporary} />
      </div>
      <div className={styles.panel}>
        <div className={styles.fieldRow}>
          <PasswordField label="Новый пароль" length={12} fill={PASSWORD.newPassword} />
          <PasswordField label="Повторите новый пароль" length={12} fill={PASSWORD.repeat} />
        </div>
        <Requirements items={passwordRequirements} fill={PASSWORD.newPassword} submit={PASSWORD.submit} />
      </div>
    </div>
  );
}

function WordForm() {
  return (
    <div className={styles.composer} data-in={WORD.form} data-out={WORD.hide} data-speed="0.18">
      <div className={styles.panel}>
        <PasswordField label="Кодовое слово" length={7} fill={WORD.fill} />
        <Requirements items={wordRequirements} fill={WORD.fill} submit={WORD.submit} />
      </div>
    </div>
  );
}

function PersonaCards() {
  return (
    <div className={`${styles.composer} ${styles.cards}`} data-track="persona-cards" data-in={24.04} data-out={29.0}>
      {photos.map(({ id, title, description }) => (
        <article className={`${onboarding.card} ${styles.card}`} key={id} data-track={id === "accountant" ? "accountant-card" : undefined}>
          <div className={styles.cardContent} data-in={24.12} data-speed="0.44">
            <Picture name={`onboarding/intro-${id}`} className={`${onboarding.portrait} ${styles[id]}`} />
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          {id === "accountant" && (
            <span className={styles.selected} data-in={PERSONA.select + 0.15} aria-label="Выбрано">✓</span>
          )}
        </article>
      ))}
      <span className={styles.cursorAnchor} data-track="cursor-anchor" aria-hidden="true" />
    </div>
  );
}

function Dialogue() {
  return (
    <>
      <Progress />
      <StepTitle />
      <Step className={styles.smsStep} title="Введите код" until={15.88}>
        <Bubble at={12.88}>Отправил код в сообщении на +7 ··· ··· 82-31</Bubble>
        <Bubble at={SMS.submit} own>{SMS_CODE}</Bubble>
        <Bubble at={SMS.reply} celebration>Отлично, код подходит</Bubble>
      </Step>
      <Skeleton from={12.25} until={13.42} className={styles.smsSkeleton} />
      <SmsForm />

      <Step className={styles.passwordStep} title="Установите пароль" until={20.2}>
        <Bubble at={16.86}>Вы вошли с временным паролем, для безопасности необходимо<br />
          создать новый, я помогу сделать его надёжным</Bubble>
        <Bubble at={PASSWORD.submit} own>Временный пароль ••••••••<br />Новый пароль ••••••••••••</Bubble>
        <Bubble at={PASSWORD.reply} celebration>Принято, спасибо</Bubble>
      </Step>
      <Skeleton from={16.34} until={17.22} />
      <PasswordForm />

      <Step className={styles.wordStep} track="word-step" title="Установите кодовое слово" until={23.93}>
        <Bubble at={21.05}>Лучше не писать фамилию или другие<br />
          персональные данные, а вот имя котика вполне подойдёт</Bubble>
        <span className={styles.details} data-in={21.23}>Подробнее</span>
        <Bubble at={WORD.submit} own>Мое кодовое слово *******</Bubble>
        <Bubble at={WORD.reply} celebration>Супер, сохранил</Bubble>
      </Step>
      <Skeleton from={20.25} until={21.32} />
      <WordForm />

      <Step className={styles.personaStep} title="Выберите вид главной" until={28.96}>
        <Bubble at={24.35}>Меняется только набор виджетов — остальные<br />
          возможности банка будут доступны как обычно</Bubble>
        <Bubble at={25.07}>Вид главной можно изменить в любой<br />
          момент на главной странице</Bubble>
        <Bubble at={PERSONA.select} own>Я — бухгалтер</Bubble>
        <Bubble at={PERSONA.select + 0.71} celebration>Отличный выбор</Bubble>
      </Step>
      <PersonaCards />
    </>
  );
}

function IntroPlayback({ onDone }: Pick<SlideProps, "onDone">) {
  const stage = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);

  useLayoutEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useLayoutEffect(() => {
    if (!stage.current) return;
    return createIntroTimeline(stage.current, reducedMotion(), () => done.current());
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
        <AssistantSurface />
        <div className={styles.orbGlass} data-track="orb-glass" style={{ maskImage: `url("${asset(ASSISTANT_SURFACE)}")` }}>
          <Picture name="onboarding/assistant-orb" className={styles.glassImage} priority />
        </div>
        <Icon path="/svg/assistant/hdr-logo-a.svg" className={styles.orbLogo} track="orb-logo" />
        <AssistantFace />
      </div>

      <LetterTitle className={styles.welcome} from={5.43} until={6.57}>{`— Добро пожаловать, ${demoUser.firstName}`}</LetterTitle>
      <LetterTitle className={styles.welcome} from={6.98} until={8.45}>Я — Альфа-Интеллект</LetterTitle>
      <Dialogue />
      <Chrome />
      <LetterTitle className={styles.setupTitle} from={31.02} until={32.27}>Настраиваю главный экран...</LetterTitle>
      <LetterTitle className={styles.setupTitle} from={32.45} until={34.93}>Готовлю приятные бонусы...</LetterTitle>
    </div>
  );
}

export function IntroScene({ active, onDone }: SlideProps) {
  return active ? <IntroPlayback onDone={onDone} /> : null;
}
