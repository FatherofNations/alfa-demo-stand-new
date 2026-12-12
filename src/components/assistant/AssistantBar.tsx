/* eslint-disable @next/next/no-img-element -- Local SVG exports use native images. */
import { asset } from "@/lib/basePath";
import styles from "./AssistantBar.module.css";

export function AssistantBar({
  prompt = "Как открыть депозит",
  value,
  attach = false,
  className,
}: {
  prompt?: string;
  value?: string;
  attach?: boolean;
  className?: string;
}) {
  return (
    <div className={className ? `${styles.bar} ${className}` : styles.bar} data-part="assistant-bar">
      <div className={styles.brand}>
        <img src={asset("/svg/home/assistant.svg")} alt="" width={28} height={28} draggable={false} />
        Альфа-Интеллект
      </div>
      <div className={styles.body}>
        <div className={styles.field} data-assistant-field="">
          {attach && <img className={styles.clip} src={asset("/svg/assistant/input-clip.svg")} alt="" width={24} height={24} draggable={false} />}
          <span className={styles.prompt} data-filled={value !== undefined || undefined}>{value ?? prompt}</span>
          <img className={styles.expand} src={asset("/svg/home/expand.svg")} alt="" width={20} height={20} draggable={false} />
        </div>
        <span className={styles.support}>
          <img src={asset("/svg/home/support.svg")} alt="" width={24} height={24} draggable={false} />
          <span>Связь с банком</span>
        </span>
      </div>
    </div>
  );
}
