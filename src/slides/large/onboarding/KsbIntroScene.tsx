"use client";

import { AssistantFace } from "@/components/AssistantCharacter/AssistantCharacter";
import { IntroIcon, IntroPlayback, LetterTitle } from "@/components/IntroPlayback/IntroPlayback";
import { Picture, type AssetName } from "@/components/Picture/Picture";
import { demoUser } from "@/lib/demoUser";
import type { SlideProps } from "@/scenarios";
import type { ReactNode } from "react";
import { BENEFITS, createKsbIntroTimeline, PROTECT, ROLE, SETUP, WELCOME } from "./ksbIntroTimeline";
import styles from "./KsbIntroScene.module.css";

const LOGO = "/svg/assistant/hdr-logo-a.svg";
const PHONE_PARTS = ["+7", " (926)", " 322", "-65", "-67"];
const PHONE = PHONE_PARTS.join("");

const roles = [
  {
    photo: "onboarding-ksb/intro-boss",
    title: "Для руководителя",
    description: <>Делегируйте задачи,<br />следите за финансами<br />и решайте любые вопросы<br />в чате с менеджером</>,
    track: "boss-card",
    portrait: styles.boss,
  },
  {
    photo: "onboarding-ksb/intro-expert",
    title: "Для эксперта",
    description: <>Ведите операционный учёт,<br />готовьте документы,<br />отправляйте ведомости<br />и платежи</>,
    portrait: styles.expert,
  },
] as const;

const benefits = [
  {
    title: <>Управляйте группой<br />компаний</>,
    description: <>Подписывайте документы и платежи,<br />узнавайте всё о тарифах<br />подключённых продуктов</>,
    icon: <><circle cx="12" cy="8" r="4" /><path d="M8.2 9a4 4 0 1 0 3.8 6.5A4 4 0 1 0 15.8 9M12 12a4 4 0 0 0 0 3.5" /></>,
  },
  {
    title: <>Следите за статусами<br />ваших заявок</>,
    description: <>Вы всегда будете знать актуальный<br />статус сделки — без звонков<br />и визитов в офис</>,
    icon: <path d="M12 20H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h13m-11 0V5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2m0 14 3.5-9 3.5 9m-6-3h5" />,
  },
  {
    title: <>Индивидуальные<br />предложения</>,
    description: <>Спамить не станем: будем предлагать<br />только те продукты, которые подходят<br />вашему бизнесу</>,
    icon: <path d="M9 4a8 8 0 1 0 11 11m-8-3V3a9 9 0 0 1 9 9Z" />,
  },
  {
    title: <>Чат с вашим<br />менеджером</>,
    description: <>Решайте любые вопросы в чате<br />с личным менеджером прямо<br />в приложении банка</>,
    icon: <><circle cx="9" cy="8" r="3" /><circle cx="17.5" cy="10" r="2" /><path d="M3 20v-1a6 6 0 0 1 12 0v1m2-5a4 4 0 0 1 4 4" /></>,
  },
] as const;

function Backdrop({ name, track }: { name: AssetName; track: string }) {
  return (
    <div className={styles.backdrop} data-track={track} aria-hidden="true">
      <Picture name={name} className={styles.background} priority />
    </div>
  );
}

function Header() {
  return (
    <header className={styles.header} data-in={ROLE.start} data-out={PROTECT.until} data-fade>
      <span className={styles.brand} role="img" aria-label="Альфа-Банк">
        <IntroIcon path={LOGO} className={styles.brandLogo} />
      </span>
      <span>Помощь</span>
    </header>
  );
}

function Progress() {
  return (
    <div className={styles.progressPosition}>
      <div className={styles.progress} data-in={ROLE.start} data-out={PROTECT.until} data-fade>
        <div className={styles.progressBar} aria-hidden="true">
          <span data-track="progress-fill" />
        </div>
        <span className={styles.progressLabel} data-in={ROLE.start} data-out={ROLE.until} data-fade>Роль в банке</span>
        <span className={styles.progressLabel} data-in={PROTECT.title} data-fade>Данные сотрудника</span>
      </div>
    </div>
  );
}

function Bubble({ at, own, children }: { at: number; own?: boolean; children: ReactNode }) {
  return <p className={own ? styles.own : styles.bubble} data-in={at} data-rise={own ? 44 : undefined}>{children}</p>;
}

function RoleStep() {
  return (
    <section className={styles.step} aria-label="Роль в банке" data-in={ROLE.start} data-out={ROLE.until} data-fade>
      <LetterTitle className={styles.stepTitle} from={ROLE.title} until={ROLE.until}>— Помогу настроить главную</LetterTitle>
      <div className={styles.messages}>
        <Bubble at={ROLE.prompt}>Осталось настроить главную. Выберите один<br />из вариантов, его потом можно будет поменять</Bubble>
        <Bubble at={ROLE.choose} own>Я — руководитель</Bubble>
        <Bubble at={ROLE.reply}>Отличный выбор</Bubble>
      </div>
      <div className={styles.roleCards} data-in={ROLE.cards}>
        {roles.map((role) => (
          <article className={styles.roleCard} data-track={"track" in role ? role.track : undefined} key={role.photo}>
            <Picture name={role.photo} className={`${styles.portrait} ${role.portrait}`} />
            <h2>{role.title}</h2>
            <p>{role.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function PhoneForm() {
  return (
    <div className={styles.form} data-in={PROTECT.form}>
      <div className={styles.phoneField} data-focus={PROTECT.fill}>
        <span className={styles.phoneLabel}>Телефон</span>
        <span className={styles.phoneNumber} aria-label={PHONE}>
          {PHONE_PARTS.map((part, index) => (
            <span key={part} data-in={PROTECT.fill + index * 0.19} data-paste aria-hidden="true">{part}</span>
          ))}
        </span>
      </div>
      <span className={styles.send} data-press={PROTECT.submit}>
        <svg className={styles.sendIcon} viewBox="0 0 24 24" role="img" aria-label="Отправить" data-out={PROTECT.submit} data-fade>
          <path d="M4 17v-2a4 4 0 0 1 4-4h11m-5-5 5 5-5 5" />
        </svg>
        <span className={styles.loading} role="img" aria-label="Отправляю" data-in={PROTECT.submit} data-out={PROTECT.confirmed} data-fade>
          <span />
        </span>
        <span className={styles.confirmed} data-in={PROTECT.confirmed} data-fade>
          <svg className={styles.sendIcon} viewBox="0 0 24 24" role="img" aria-label="Отправлено">
            <path d="m6 12 4 4 8-8" />
          </svg>
        </span>
      </span>
    </div>
  );
}

function ProtectStep() {
  return (
    <div className={styles.protectPosition}>
      <section className={styles.step} aria-label="Данные сотрудника" data-in={PROTECT.title} data-out={PROTECT.until} data-fade>
        <LetterTitle className={styles.stepTitle} from={PROTECT.title} until={PROTECT.until}>— Повысьте защиту</LetterTitle>
        <div className={styles.messages}>
          <Bubble at={PROTECT.prompt}>Надёжнее и безопаснее, когда у сотрудника есть свой доступ.<br />Просто укажите телефон — отправлю ему приглашение</Bubble>
          <span className={styles.skip} data-in={PROTECT.prompt + 0.38} data-out={PROTECT.submit}>Пропустить шаг</span>
          <Bubble at={PROTECT.submit} own>Хочу добавить сотрудника {PHONE}</Bubble>
          <Bubble at={PROTECT.reply}>Я отправил ему приглашение. После того,<br />как он его примет, добавлю его в систему</Bubble>
        </div>
        <PhoneForm />
      </section>
    </div>
  );
}

function BossBenefits() {
  return (
    <section className={styles.benefits} aria-label="Преимущества Альфа-Босса" data-in={BENEFITS.start} data-out={BENEFITS.until} data-fade>
      <LetterTitle className={styles.benefitsTitle} from={BENEFITS.title} until={BENEFITS.until}>Встречайте, Альфа-Босс</LetterTitle>
      <div className={styles.benefitCards}>
        {benefits.map(({ title, description, icon }, index) => (
          <article className={styles.benefitCard} key={index} data-in={BENEFITS.cards + index * 0.09}>
            <h2>{title}</h2>
            <p>{description}</p>
            <span className={styles.benefitIcon} aria-hidden="true"><svg viewBox="0 0 24 24">{icon}</svg></span>
          </article>
        ))}
      </div>
      <div className={styles.benefitsAction} data-in={BENEFITS.button}>
        {/* ползунок: курсор берёт стрелку и тянет её к правому краю, подпись тает */}
        <div className={styles.cta}>
          <span className={styles.ctaLabel} data-track="enter-label">Перейти в Альфа-Босс</span>
          <span className={styles.ctaArrow} data-track="enter-knob" aria-hidden="true">
            <svg className={styles.enterIcon} viewBox="0 0 24 24">
              <path d="M4 12h15m-6-6 6 6-6 6" />
            </svg>
          </span>
        </div>
      </div>
    </section>
  );
}

export function KsbIntroScene({ active, onDone }: SlideProps) {
  if (!active) return null;
  return (
    <IntroPlayback className={styles.stage} onDone={onDone} timeline={createKsbIntroTimeline} scene="ksb">
      <Backdrop name="onboarding-ksb/bg-orb-appear" track="opening-backdrop" />
      <div className={styles.welcomeBackdrop} data-track="welcome-backdrop" aria-hidden="true" />
      <div className={styles.planet} data-track="planet" aria-hidden="true">
        <Picture name="onboarding-ksb/planet" className={styles.background} />
      </div>
      <Backdrop name="onboarding-ksb/bg-form" track="dialogue-backdrop" />
      <Backdrop name="onboarding-ksb/bg-benefits" track="benefits-backdrop" />
      <div className={styles.benefitsOrb} data-track="benefits-orb" aria-hidden="true">
        <Picture name="onboarding-ksb/benefits-orb" className={styles.background} />
      </div>
      <Backdrop name="onboarding-ksb/bg-setup" track="setup-backdrop" />

      <div className={styles.orb} data-track="orb" aria-hidden="true">
        <Picture name="onboarding-ksb/assistant-glass" className={styles.background} priority />
        <div className={styles.orbLogo} data-track="orb-logo">
          <Picture name="onboarding-ksb/glass-orb" className={styles.background} priority />
        </div>
        <div className={styles.facePosition} data-track="face-position"><AssistantFace /></div>
      </div>

      <LetterTitle className={styles.welcomeTitle} from={WELCOME.title} until={WELCOME.until}>{`— Добро пожаловать, ${demoUser.firstName}`}</LetterTitle>
      <Header />
      <Progress />
      <RoleStep />
      <ProtectStep />
      <BossBenefits />
      <LetterTitle className={styles.setupTitle} from={SETUP.title} until={SETUP.until}>Настраиваю главный экран...</LetterTitle>

      <span className={`${styles.cursorAnchor} ${styles.roleCursor}`} data-track="role-cursor" aria-hidden="true" />
      <span className={`${styles.cursorAnchor} ${styles.benefitsCursor}`} data-track="benefits-cursor" aria-hidden="true" />
    </IntroPlayback>
  );
}
