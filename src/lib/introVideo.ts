import { asset } from "@/lib/basePath";

/**
 * Временный ролик входа ММБ (запись экрана «Я — Альфа-Интеллект» → регистрация → «Выберите вид главной»
 * → «Готовлю приятные бонусы...»), вместо экранов 3–5. Два варианта: VP9/WebM ~1,5 МБ и H.264/MP4 ~3,5 МБ —
 * берём один, и предзагрузка качает именно его, чтобы слайд играл из кэша.
 */
export const INTRO_WEBM = "/video/onboarding.webm";
export const INTRO_MP4 = "/video/onboarding.mp4";

let picked: string | undefined;

/** Путь без префикса: WebM, если браузер его играет, иначе MP4 */
export function introVideoPath() {
  if (picked) return picked;
  if (typeof document === "undefined") return INTRO_MP4;
  const probe = document.createElement("video");
  picked = probe.canPlayType('video/webm; codecs="vp9"') === "probably" ? INTRO_WEBM : INTRO_MP4;
  return picked;
}

export const introVideoUrl = () => asset(introVideoPath());
