import type { Metadata } from "next";
import { CursorLab } from "@/components/CursorLab/CursorLab";

export const metadata: Metadata = { title: "Курсор · площадка" };

/** Площадка для настройки движения курсора Альфа-Интеллекта — служебная, в стенд не входит */
export default function CursorPage() {
  return <CursorLab />;
}
