import { createContext, useCallback, useEffect, useRef } from "react";
import { asset } from "@/lib/basePath";
import type { ScenarioId, Slide } from "@/scenarios";
import type { ScenePlayback } from "./timeline";

export const INTRO_MUSIC = "/audio/first-login.mp3";
const FADE_IN = 2;
const FADE_OUT = 2;
const SILENT_TAIL_MS = 120; // к первому кадру дашборда затихает и выходной буфер устройства
const RELEASE = 0.06; // короткий спад при выходе посреди ноты

let context: AudioContext | undefined;
let track: Promise<AudioBuffer | undefined> | undefined;

function prepare() {
  if (!window.AudioContext) return;
  try {
    const audio = context ??= new AudioContext();
    if (audio.state !== "running") void audio.resume().catch(() => undefined);
    track ??= fetch(asset(INTRO_MUSIC))
      .then((response) => {
        if (!response.ok) throw new Error("Intro music unavailable");
        return response.arrayBuffer();
      })
      .then((bytes) => audio.decodeAudioData(bytes))
      .catch(() => {
        // Сбой загрузки не задерживает вход. На следующем запуске попробуем снова.
        track = undefined;
        return undefined;
      });
    return { audio, track };
  } catch {
    // Устройство может не разрешить создание аудиоконтекста.
    return;
  }
}

/** Готовим аудио во время пользовательского жеста, пока курсор летит к кнопке входа. */
export function armIntroMusic() {
  const controller = new AbortController();
  const unlock = () => {
    if (prepare()?.audio.state === "running") controller.abort();
  };
  for (const event of ["pointerup", "touchend", "click", "keydown"]) {
    window.addEventListener(event, unlock, { capture: true, signal: controller.signal });
  }
  return () => controller.abort();
}

/** Одна дорожка на Face ID и следующую за ним анимацию. */
function playIntroMusic(start: number) {
  const player = prepare();
  if (!player) return;
  const { audio } = player;
  const controller = new AbortController();
  const { signal } = controller;
  let end = Infinity;
  let hiddenAt: number | undefined;
  let buffer: AudioBuffer | undefined;
  let playing: { source: AudioBufferSourceNode; gain: AudioParam; fadeAt?: number } | undefined;

  function silence() {
    if (!playing) return;
    const { source, gain } = playing;
    playing = undefined;
    if (audio.state !== "running") {
      source.stop();
      return;
    }
    const now = audio.currentTime;
    const level = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(level, now);
    gain.linearRampToValueAtTime(0, now + RELEASE);
    source.stop(now + RELEASE);
  }

  // Точное время финала становится известно при запуске сцены после Face ID.
  // Добавляем затухание к уже звучащей дорожке, не прерывая нарастание громкости.
  function scheduleEnd() {
    if (!playing || !Number.isFinite(end)) return;
    const left = (end - performance.now()) / 1000;
    if (left <= 0.1) return silence();
    const until = audio.currentTime + left;
    const { source, gain } = playing;
    // Если сцена смонтировалась повторно, заменяем только её финальный спад.
    if (playing.fadeAt !== undefined) gain.cancelScheduledValues(playing.fadeAt);
    playing.fadeAt = Math.max(audio.currentTime + 0.08, until - FADE_OUT);
    gain.setValueAtTime(Math.min(1, left / FADE_OUT), playing.fadeAt);
    gain.linearRampToValueAtTime(0, until);
    source.stop(until);
  }

  // В фоне Face ID может ждать следующего кадра сколько угодно. Время ожидания
  // не расходует трек. После Face ID у сцены уже есть собственная шкала времени.
  function resumeScan(now: number) {
    if (hiddenAt === undefined) return;
    start += Math.max(0, now - hiddenAt);
    hiddenAt = undefined;
  }

  function sync() {
    if (document.hidden && !Number.isFinite(end)) hiddenAt ??= performance.now();
    if (signal.aborted || document.hidden || audio.state !== "running") {
      silence();
      return;
    }
    if (!buffer || playing) return;

    // Поздняя загрузка, разрешение звука или возврат на вкладку — продолжаем с текущего кадра.
    const time = performance.now();
    resumeScan(time);
    const offset = Math.max(0, (time - start) / 1000);
    const left = Math.min(buffer.duration - offset, (end - time) / 1000);
    if (left <= 0.1) return;
    const now = audio.currentTime;
    const gain = audio.createGain();
    const rise = Math.max(0.08, FADE_IN - offset);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(Math.min(1, left / FADE_OUT), now + rise);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(gain).connect(audio.destination);
    playing = { source, gain: gain.gain };
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (playing?.source === source) playing = undefined;
    };
    source.start(now, offset);
    scheduleEnd();
  }

  const disarm = armIntroMusic();
  document.addEventListener("visibilitychange", sync, { signal });
  audio.addEventListener("statechange", sync, { signal });
  void player.track.then((decoded) => {
    buffer = decoded;
    sync();
  });
  return {
    finishWith(scene: ScenePlayback) {
      resumeScan(scene.start);
      end = scene.start + scene.duration * 1000 - SILENT_TAIL_MS;
      scheduleEnd();
    },
    stop() {
      controller.abort();
      disarm();
      silence();
    },
  };
}

export const IntroMusicContext = createContext<((scene: ScenePlayback) => void) | null>(null);

/** Удерживаем звук при смене слайда биометрии на сцену в каждом из плееров. */
export function useIntroMusic(scenario: ScenarioId | null, phase: Slide["introMusic"]) {
  const group = phase ? scenario : null;
  const music = useRef<ReturnType<typeof playIntroMusic>>(undefined);

  useEffect(() => {
    if (!group) return;
    return () => {
      music.current?.stop();
      music.current = undefined;
    };
  }, [group]);

  useEffect(() => {
    if (phase !== "biometrics") return;
    music.current?.stop();
    music.current = playIntroMusic(performance.now());
  }, [group, phase]);

  const followScene = useCallback((scene: ScenePlayback) => {
    // При входе по прямой ссылке на третий слайд биометрии не было.
    music.current ??= playIntroMusic(scene.start);
    music.current?.finishWith(scene);
  }, []);

  return group ? followScene : null;
}
