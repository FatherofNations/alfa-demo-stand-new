import { asset } from "@/lib/basePath";
import styles from "./RestartButton.module.css";

export function RestartButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className={styles.restart}
      aria-label="На главную"
      data-player-restart
      onClick={onClick}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset("/svg/welcome/house-line.svg")} alt="" width={32} height={32} draggable={false} />
    </button>
  );
}
