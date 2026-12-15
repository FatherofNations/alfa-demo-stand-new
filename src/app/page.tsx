import type { Metadata } from "next";
import { App } from "@/components/App";
import { asset } from "@/lib/basePath";

const site = new URL(asset("/"), process.env.SITE_ORIGIN || "https://design.alfadigital.dev");
const preview = {
  url: new URL("alfa-business-preview.jpg", site).href,
  type: "image/jpeg",
  width: 1200,
  height: 630,
  alt: "Персонализация Альфа-Бизнес. Предприниматель, Бухгалтер, Финансовый эксперт и Альфа-Босс",
};
const share = {
  title: "Персонализация Альфа-Бизнес",
  description: "Посмотрите, как меняется интерфейс банка для каждой из четырёх ролей.",
  images: [preview],
};

export const metadata: Metadata = {
  openGraph: { ...share, type: "website", locale: "ru_RU", url: site.href },
  twitter: { ...share, card: "summary_large_image" },
};

export default function Home() {
  return <App />;
}
