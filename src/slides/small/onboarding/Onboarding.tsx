import { Picture } from "@/components/Picture/Picture";
import { asset } from "@/lib/basePath";
import styles from "./Onboarding.module.css";

const personas = [
  {
    id: "entrepreneur",
    title: "Предприниматель",
    lines: ["Легкий интерфейс", "для ведения бизнеса"],
    photo: "onboarding/entrepreneur",
  },
  {
    id: "accountant",
    title: "Бухгалтер",
    lines: ["Продвинутый интерфейс", "для углубленной работы"],
    photo: "onboarding/accountant",
  },
] as const;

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
      <span className={styles.sound} role="img" aria-label="Звук включён">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/svg/onboarding/sound.svg")} alt="" width={24} height={24} draggable={false} />
      </span>
    </>
  );
}

export function MmbHello({ className }: { className?: string }) {
  return (
    <div className={[styles.screen, styles.light, className].filter(Boolean).join(" ")} data-node-id="6854:629132">
      <OnboardingChrome />
    </div>
  );
}

export function MmbPersona({ className }: { className?: string }) {
  return (
    <div className={[styles.screen, styles.light, className].filter(Boolean).join(" ")} data-node-id="6854:628931">
      <OnboardingChrome />
      <div className={styles.prompt}>
        <h1>— Выберите вид главной</h1>
        <p className={styles.note}>
          Меняется только набор виджетов — остальные<br />
          возможности банка будут доступны как обычно
        </p>
        <p className={styles.note}>
          Вид главной можно изменить в любой<br />
          момент на главной странице
        </p>
      </div>
      <div className={styles.cards}>
        {personas.map(({ id, title, lines, photo }) => (
          <article className={styles.card} key={id} data-persona={id}>
            <Picture name={photo} className={styles.portrait} />
            <h2>{title}</h2>
            <p>{lines[0]}<br />{lines[1]}</p>
          </article>
        ))}
      </div>
      <Picture name="onboarding/assistant-orb" className={styles.personaOrb} />
    </div>
  );
}

export function MmbSetup({ className }: { className?: string }) {
  return (
    <div className={[styles.screen, styles.setup, className].filter(Boolean).join(" ")} data-node-id="6854:628922">
      <Picture name="onboarding/assistant-orb" className={styles.setupOrb} />
      <h1 className={styles.setupLabel}>Настраиваю главный экран...</h1>
    </div>
  );
}
