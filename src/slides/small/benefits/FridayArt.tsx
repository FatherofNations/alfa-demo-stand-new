import { Picture } from "@/components/Picture/Picture";
import s from "./FridayArt.module.css";

/** Слои иллюстрации «Альфа-Пятница» снизу вверх; закрытые части дорисованы, чтобы слои могли двигаться. */
const LAYERS = ["red", "purple", "green", "coin"] as const;

/** Зацикленная анимация: слои плавно дрейфуют, покачиваются вокруг своей оси и «дышат», монета поворачивается. */
export function FridayArt({ className }: { className?: string }) {
  return (
    <div className={className}>
      {LAYERS.map((l) => (
        <div key={l} className={s.layer} data-layer={l}>
          <Picture name={`benefits/friday-${l}`} className={s.img} />
        </div>
      ))}
    </div>
  );
}
