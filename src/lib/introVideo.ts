/**
 * Видео-вступление (экран 3 «Малого бизнеса»): один <video> на всё приложение.
 *
 * Звук. Safari (а на iPad — любой браузер) пускает видео со звуком, только если play()
 * вызван в обработчике жеста. Слайд с видео открывается жестом, но запускаем ролик позже —
 * после анимации арки. Поэтому элемент «разблокируем» заранее, на первом же касании/клавише:
 * WebKit снимает ограничение со всего элемента, когда load()/play() вызваны внутри жеста,
 * и дальше play() со звуком работает из таймеров. Разблокировка — muted play → pause, без звука.
 * Chromium пускает звук после любого взаимодействия со страницей (sticky activation).
 * Если звук всё же не дали — играем без звука (playIntro).
 *
 * Затухание в конце (fadeOutIntro). На iPad `video.volume` только для чтения, поэтому звук идёт
 * через Web Audio: AudioContext создаём и будим в том же жесте, ролик подключаем к GainNode
 * при запуске — только если контекст реально работает (иначе звук пропал бы), иначе — volume.
 */

import { asset } from "@/lib/basePath";

export const INTRO_VIDEO_SRC = asset("/video/intro.mp4");
export const INTRO_POSTER = asset("/assets/intro/poster.webp");

let video: HTMLVideoElement | null = null;
let unlocked = false;

type AudioChain = {
  ctx: AudioContext;
  gain: GainNode;
  source?: MediaElementAudioSourceNode;
};
let audio: AudioChain | null = null;

/** Будит контекст на жестах: Safari усыпляет его, например, после сворачивания вкладки */
function installAudioWake() {
  const wake = () => {
    if (audio && audio.ctx.state !== "running")
      void audio.ctx.resume().catch(() => {});
  };
  ["pointerup", "keydown", "touchend"].forEach((e) =>
    window.addEventListener(e, wake, true),
  );
}

function createAudio() {
  if (audio) return;
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return;
  try {
    const ctx = new Ctx();
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    audio = { ctx, gain };
    void ctx.resume().catch(() => {});
    installAudioWake();
  } catch {
    audio = null;
  }
}

let fadeRaf = 0;

/** Громкость обратно на 1 (новый показ ролика) */
function resetVolume(v: HTMLVideoElement) {
  cancelAnimationFrame(fadeRaf);
  v.volume = 1;
  if (audio) {
    audio.gain.gain.cancelScheduledValues(audio.ctx.currentTime);
    audio.gain.gain.setValueAtTime(1, audio.ctx.currentTime);
  }
}

/** Плавная кривая 1 → 0 (полуволна косинуса): без щелчка в начале и в конце */
const fadeCurve = (t: number) =>
  0.5 + 0.5 * Math.cos(Math.PI * Math.min(Math.max(t, 0), 1));

/** Затухание звука за `seconds` секунд */
export function fadeOutIntro(v: HTMLVideoElement, seconds: number) {
  if (audio?.source && audio.ctx.state === "running") {
    const { gain, ctx } = audio;
    const curve = Float32Array.from({ length: 64 }, (_, i) =>
      fadeCurve(i / 63),
    );
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setValueCurveAtTime(curve, ctx.currentTime, seconds);
    return;
  }
  const t0 = performance.now();
  const step = () => {
    const k = (performance.now() - t0) / (seconds * 1000);
    v.volume = fadeCurve(k);
    if (k < 1) fadeRaf = requestAnimationFrame(step);
  };
  cancelAnimationFrame(fadeRaf);
  fadeRaf = requestAnimationFrame(step);
}

export function getIntroVideo() {
  if (!video) {
    video = document.createElement("video");
    video.src = INTRO_VIDEO_SRC;
    video.poster = INTRO_POSTER;
    video.preload = "auto";
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.disablePictureInPicture = true;
    video.controls = false;
  }
  return video;
}

/** Вызывать синхронно в обработчике жеста. Повторные вызовы ничего не делают. */
export function unlockIntroVideo() {
  if (unlocked) return;
  unlocked = true;
  createAudio();
  const v = getIntroVideo();
  if (!v.paused) return;
  v.muted = true;
  v.load();
  v.play()
    .then(() => {
      // если к этому моменту ролик уже запустил слайд — не мешаем
      if (v.dataset.owner) return;
      v.pause();
      v.currentTime = 0;
    })
    .catch(() => {})
    .finally(() => {
      if (!v.dataset.owner) v.muted = false;
    });
}

/** Сбросить громкость после ухода со слайда */
export const restoreIntroVolume = (v: HTMLVideoElement) => resetVolume(v);

/** Ставит разблокировку на первое взаимодействие со страницей. Возвращает отписку. */
export function installIntroVideoUnlock() {
  const events = ["pointerup", "keydown", "touchend", "click"] as const;
  const handler = () => {
    unlockIntroVideo();
    events.forEach((e) => window.removeEventListener(e, handler, true));
  };
  events.forEach((e) => window.addEventListener(e, handler, true));
  return () =>
    events.forEach((e) => window.removeEventListener(e, handler, true));
}

/** Запуск со звуком; если браузер не дал — без звука. */
export async function playIntro(v: HTMLVideoElement) {
  resetVolume(v);
  // в цепочку Web Audio — только при работающем контексте (подключение необратимо)
  if (audio && !audio.source && audio.ctx.state === "running") {
    try {
      audio.source = audio.ctx.createMediaElementSource(v);
      audio.source.connect(audio.gain);
    } catch {
      /* без затухания через Web Audio — останется volume */
    }
  }
  v.muted = false;
  try {
    await v.play();
  } catch (e) {
    if ((e as DOMException)?.name !== "NotAllowedError") throw e;
    v.muted = true;
    await v.play();
  }
}
