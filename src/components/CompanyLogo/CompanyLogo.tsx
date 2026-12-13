import { Picture, type AssetName } from "@/components/Picture/Picture";
import { asset } from "@/lib/basePath";

export type CompanyLogoName = AssetName | "lime-fan" | "courier";

/** Общие логотипы в остатках Альфа-Босса и в лентах операций ММБ. */
export function CompanyLogo({ name, className }: { name: CompanyLogoName; className: string }) {
  if (name === "courier") {
    // eslint-disable-next-line @next/next/no-img-element -- локальный векторный знак
    return <img src={asset("/svg/companies/courier.svg")} className={className} alt="" draggable={false} />;
  }
  if (name !== "lime-fan") return <Picture name={name} className={className} />;

  return (
    <svg className={className} width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
      <path
        fill="#00231F"
        d="M20 0c3.9 0 7.14.28 9.74.65a11.33 11.33 0 0 1 9.61 9.61C39.72 12.86 40 16.1 40 20s-.28 7.14-.65 9.74a11.33 11.33 0 0 1-9.61 9.61C27.14 39.72 23.9 40 20 40s-7.14-.28-9.74-.65a11.33 11.33 0 0 1-9.61-9.61C.28 27.14 0 23.9 0 20s.28-7.14.65-9.74A11.33 11.33 0 0 1 10.26.65C12.86.28 16.1 0 20 0Z"
      />
      <g fill="#D1FC35">
        <path d="M32.5 29 24.7 11.2A4.07 4.07 0 1 1 32.5 9.6Z" />
        <path d="M31.4 29.5 16 16.6A3.91 3.91 0 1 1 22 11.8Z" />
        <path d="M30.6 30.5 10.5 24.6A3.54 3.54 0 1 1 13.6 18.3Z" />
        <path d="M30.3 31.6 9.1 33.5A3.48 3.48 0 1 1 9.6 26.6Z" />
      </g>
    </svg>
  );
}
