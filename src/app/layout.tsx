import type { Metadata, Viewport } from "next";
import { alfaInterfaceSans, styreneUI } from "@/styles/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Демо-стенд",
  description: "Интерактивная демонстрация интерфейсов",
  appleWebApp: {
    capable: true,
    title: "Демо-стенд",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ru"
      className={`${alfaInterfaceSans.variable} ${styreneUI.variable}`}
      // Расширения браузера дописывают атрибуты в <html> до гидрации (напр. data-anl-ext)
      suppressHydrationWarning
    >
      <body>{children}</body>
    </html>
  );
}
