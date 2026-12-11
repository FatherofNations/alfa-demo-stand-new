import { asset } from "@/lib/basePath";

/**
 * Ролики смены персоны — по одному <video> на ролик на всё приложение.
 * Создаём и начинаем грузить заранее, ещё на экране выбора роли, чтобы в момент нажатия
 * первый кадр уже был декодирован, а ролик стартовал без паузы.
 * Слайд перехода переносит этот же элемент к себе (appendChild) — без повторной загрузки.
 */
const videos = new Map<string, HTMLVideoElement>();

function load(src: string): HTMLVideoElement | undefined {
  if (typeof document === "undefined") return undefined;
  let video = videos.get(src);
  if (!video) {
    video = document.createElement("video");
    video.src = asset(src);
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.disablePictureInPicture = true;
    video.setAttribute("aria-hidden", "true");
    video.load();
    videos.set(src, video);
  }
  return video;
}

/** МСБ: бухгалтер → предприниматель */
export const personaVideo = () => load("/video/persona-switch.mp4");
/** КСБ: Альфа-Босс → Финансовый эксперт */
export const expertVideo = () => load("/video/persona-switch-ksb.mp4");
