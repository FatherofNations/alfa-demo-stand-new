import { asset } from "@/lib/basePath";
import styles from "./AccountLogo.module.css";

/** Знаки банков из окна подключения мультибанка (7278:461701), без обводки стопки. */
export function AccountLogo({ name, size, alt = "" }: { name: string; size: 20 | 24; alt?: string }) {
  const src = name === "expert-alfa" ? "/assets/ksb-expert/bank-alfa.png" : `/svg/ksb/${name}.svg`;
  // eslint-disable-next-line @next/next/no-img-element -- локальные иконки статического стенда
  return <img className={styles.logo} src={asset(src)} alt={alt} width={size} height={size} draggable={false} />;
}
