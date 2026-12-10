import { demoUser } from "@/lib/demoUser";
import { Picture } from "@/components/Picture/Picture";
import { asset } from "@/lib/basePath";
import styles from "./Onboarding.module.css";

const personas = [
  {
    id: "boss",
    title: "Для руководителя",
    lines: ["Делегируйте задачи,", "следите за финансами", "и решайте любые вопросы", "в чате с менеджером"],
    photo: "onboarding-ksb/boss",
  },
  {
    id: "expert",
    title: "Для эксперта",
    lines: ["Ведите операционный учёт,", "готовьте документы,", "отправляйте ведомости", "и платежи"],
    photo: "onboarding-ksb/expert",
  },
] as const;

export function KsbOrb({ className }: { className?: string }) {
  return (
    <div className={[styles.screen, styles.orbScene, className].filter(Boolean).join(" ")} data-node-id="6853:227596">
      <Picture name="onboarding-ksb/glass-orb" className={styles.glassOrb} />
    </div>
  );
}

export function KsbWelcome({ className }: { className?: string }) {
  return (
    <div className={[styles.screen, styles.welcome, className].filter(Boolean).join(" ")} data-node-id="6853:227584">
      <Picture name="onboarding-ksb/planet" className={styles.planet} />
      <h1 className={styles.welcomeTitle}>—<span>Добро пожаловать, {demoUser.firstName}</span></h1>
    </div>
  );
}

export function KsbPersona({ className }: { className?: string }) {
  return (
    <div className={[styles.screen, styles.persona, className].filter(Boolean).join(" ")} data-node-id="6853:227607">
      <div className={styles.progress}>
        <div className={styles.progressTrack} role="progressbar" aria-label="Роль в банке" aria-valuenow={50}>
          <div className={styles.progressFill} />
        </div>
        <p>Роль в банке</p>
      </div>
      <div className={styles.prompt}>
        <Picture name="onboarding-ksb/role-orb" className={styles.roleOrb} />
        <div>
          <h1>Для кого настроить<br />интернет-банк?</h1>
          <p className={styles.note}>
            Настроим интерфейс под ваши задачи.<br />
            Можно изменить позднее в переключателе «Режим главной»
          </p>
        </div>
      </div>
      <div className={styles.cards}>
        {personas.map(({ id, title, lines, photo }) => (
          <article className={styles.card} key={id} data-persona={id}>
            <Picture name={photo} className={styles.portrait} />
            <h2>{title}</h2>
            <p>{lines.map((line) => <span key={line}>{line}</span>)}</p>
            {id === "boss" && (
              <span className={styles.badge} role="img" aria-label="Альфа Босс">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={asset("/svg/onboarding-ksb/boss-badge-alfa.svg")} alt="" width={42} height={20} draggable={false} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={asset("/svg/onboarding-ksb/boss-badge-boss.svg")} alt="" width={62} height={20} draggable={false} />
              </span>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
