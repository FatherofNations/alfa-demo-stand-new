import type { Metadata } from "next";
import { App } from "@/components/App";

export const metadata: Metadata = { title: "Демо-стенд · v2" };

/** Плеер v2: интерфейс на весь экран, листание касанием левой/правой половины */
export default function HomeV2() {
  return <App version={2} />;
}
