import { asset } from "@/lib/basePath";
import type { Stop } from "./path";
import styles from "./office.module.css";

export function Poster({ stop = "street", loading = true }: { stop?: Stop | null; loading?: boolean }) {
  return (
    <div className={styles.poster}>
      {stop && (
        <picture>
          <source media="(max-aspect-ratio: 89/100)" srcSet={asset("/offices/" + stop + "-phone.webp")} />
          <img alt="" src={asset("/offices/" + stop + "-still.webp")} />
        </picture>
      )}
      {loading && <span role="status">Загружаем офисы…</span>}
    </div>
  );
}
