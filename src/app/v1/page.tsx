import type { Metadata } from "next";
import { App } from "@/components/App";

export const metadata: Metadata = { title: "Демо-стенд · v1" };

/** Плеер v1: интерфейс в ноутбуке, кнопки и карточка персоны справа */
export default function HomeV1() {
  return <App version={1} />;
}
