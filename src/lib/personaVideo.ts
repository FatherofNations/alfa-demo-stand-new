import { asset } from "@/lib/basePath";

/**
 * Ролик смены персоны (бухгалтер → предприниматель) — один <video> на всё приложение.
 * Создаём и начинаем грузить заранее, ещё на экране бухгалтера, чтобы в момент нажатия
 * на «Предприниматель» первый кадр уже был декодирован, а ролик стартовал без паузы.
 * Слайд перехода переносит этот же элемент к себе (appendChild) — без повторной загрузки.
 */
let video: HTMLVideoElement | undefined;

export function personaVideo(): HTMLVideoElement | undefined {
  if (typeof document === "undefined") return undefined;
  if (!video) {
    video = document.createElement("video");
    video.src = asset("/video/persona-switch.mp4");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.disablePictureInPicture = true;
    video.setAttribute("aria-hidden", "true");
    video.load();
  }
  return video;
}
