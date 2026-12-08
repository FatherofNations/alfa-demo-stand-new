import type { CSSProperties, ReactNode } from "react";
import styles from "./LoginModal.module.css";

export function LoginModal({
  icon,
  className,
  style,
}: {
  icon?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={className ? `${styles.card} ${className}` : styles.card}
      style={style}
    >
      <h2 className={styles.title}>Вход</h2>
      <span className={styles.close} aria-hidden="true">
        <svg className={styles.cross} width="100%" height="100%" viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M15.707 5.70703L11.4141 10L15.707 14.293L14.293 15.707L10 11.4141L5.70703 15.707L4.29297 14.293L8.58594 10L4.29297 5.70703L5.70703 4.29297L10 8.58594L14.293 4.29297L15.707 5.70703Z"
            fill="#000"
          />
        </svg>
      </span>
      <div className={styles.icon}>{icon}</div>
      <p className={styles.instruction}>Используйте Face ID</p>
      <p className={styles.description}>
        Вы войдёте в сервис «id.alfabank.ru», используя ключ входа для учетной записи
      </p>
    </div>
  );
}
