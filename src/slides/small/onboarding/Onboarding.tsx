import { useId } from "react";
import { demoUser } from "@/lib/demoUser";
import { Picture, type AssetName } from "@/components/Picture/Picture";
import { asset } from "@/lib/basePath";
import styles from "./Onboarding.module.css";

const personas = [
  {
    id: "entrepreneur",
    title: "Предприниматель",
    lines: ["Легкий интерфейс", "для ведения бизнеса"],
    photo: "onboarding/entrepreneur",
  },
  {
    id: "accountant",
    title: "Бухгалтер",
    lines: ["Продвинутый интерфейс", "для углубленной работы"],
    photo: "onboarding/accountant",
  },
] as const;

/** В экспортах ММБ белая подложка запечена в портрет. Плавно убираем её
 * в диапазоне 234–251, чтобы сохранить тонкие волосы и сглаживание краёв. */
export function PersonaPortrait({ name, className }: { name: AssetName; className?: string }) {
  const filterId = useId();
  return (
    <>
      <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
        <filter id={filterId} colorInterpolationFilters="sRGB">
          <feColorMatrix values="1 0 0 0 0
                                 0 1 0 0 0
                                 0 0 1 0 0
                                -5 -5 -5 0 14.76" />
          <feComposite operator="in" in2="SourceGraphic" />
        </filter>
      </svg>
      <Picture
        name={name}
        className={[styles.portrait, className].filter(Boolean).join(" ")}
        style={{ filter: `url(#${filterId})` }}
      />
    </>
  );
}

function SoundButton() {
  return (
    <span className={styles.sound} role="img" aria-label="Звук включён">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset("/svg/onboarding/sound.svg")} alt="" width={24} height={24} draggable={false} />
    </span>
  );
}

/** Фон экранов ММБ до главной: размытые пятна (Figma «Background», 40%), запечены — assets-src/onboarding/bg-*.png */
function Backdrop({ name, className }: { name: "hello" | "persona" | "setup"; className?: string }) {
  return (
    <div className={[styles.backdrop, className].filter(Boolean).join(" ")} aria-hidden>
      <Picture name={`onboarding/bg-${name}`} className={styles.backdropImage} priority />
    </div>
  );
}

function OnboardingChrome() {
  return (
    <>
      <header className={styles.header}>
        <span className={styles.logo} role="img" aria-label="Альфа-Банк">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={asset("/svg/assistant/hdr-logo-a.svg")} alt="" width={24} height={24} draggable={false} />
        </span>
        <span>Помощь</span>
      </header>
      <SoundButton />
    </>
  );
}

/**
 * Figma 6953:177256 «Появление текста»: после входа по Face ID проявляется фон,
 * снизу поднимается шарик ассистента, затем — заголовок «— Добро пожаловать, Анна».
 */
export function MmbHello({ className }: { className?: string }) {
  return (
    <div className={[styles.screen, styles.hello, className].filter(Boolean).join(" ")} data-node-id="6953:177256">
      <Backdrop name="hello" className={styles.helloBackdrop} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.helloOrb} src={asset("/svg/onboarding/orb.svg")} alt="" draggable={false} />
      <h1 className={styles.helloTitle}>
        <span className={styles.helloDash}>—</span>
        <span className={styles.helloText}>Добро пожаловать, {demoUser.firstName}</span>
      </h1>
      <div className={styles.helloSound}>
        <SoundButton />
      </div>
    </div>
  );
}

export function MmbPersona({ className }: { className?: string }) {
  return (
    <div className={[styles.screen, className].filter(Boolean).join(" ")} data-node-id="6854:628931">
      <Backdrop name="persona" />
      <OnboardingChrome />
      <div className={styles.prompt}>
        <h1>— Выберите вид главной</h1>
        <p className={styles.note}>
          Меняется только набор виджетов — остальные<br />
          возможности банка будут доступны как обычно
        </p>
        <p className={styles.note}>
          Вид главной можно изменить в любой<br />
          момент на главной странице
        </p>
      </div>
      <div className={styles.cards}>
        {personas.map(({ id, title, lines, photo }) => (
          <article className={styles.card} key={id} data-persona={id}>
            <PersonaPortrait name={photo} />
            <h2>{title}</h2>
            <p>{lines[0]}<br />{lines[1]}</p>
          </article>
        ))}
      </div>
      <Picture name="onboarding/assistant-orb" className={styles.personaOrb} />
    </div>
  );
}

export function MmbSetup({ className, play }: { className?: string; play?: boolean }) {
  return (
    <div
      className={[styles.screen, className].filter(Boolean).join(" ")}
      data-node-id="6854:628922"
      data-setup={play === undefined ? undefined : play ? "in" : "wait"}
    >
      <Backdrop name="setup" />
      <Picture name="onboarding/assistant-orb" className={styles.setupOrb} />
      <h1 className={styles.setupLabel}>Настраиваю главный экран...</h1>
    </div>
  );
}
