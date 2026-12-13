import type { Ref } from "react";

const colors = ["#f888ac", "#c293ef", "#f7de8c", "#8ddcd7", "#759df2"];

/** У первого входа и обмена одна палитра, а движение задаёт каждая сцена. */
export function Confetti({ className, count, at, ref }: {
  className: string;
  count: number;
  at?: number;
  ref?: Ref<HTMLSpanElement>;
}) {
  return (
    <span ref={ref} className={className} aria-hidden="true" data-burst={at}>
      {Array.from({ length: count }, (_, i) => (
        <i key={i} style={{ backgroundColor: colors[i % colors.length] }} />
      ))}
    </span>
  );
}
