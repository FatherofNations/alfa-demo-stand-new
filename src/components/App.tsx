"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Welcome } from "@/components/screens/Welcome/Welcome";
import { Player } from "@/components/screens/Player/Player";
import { PlayerV2 } from "@/components/screens/PlayerV2/PlayerV2";
import { PlayerStrip } from "@/components/screens/PlayerStrip/PlayerStrip";
import { Final } from "@/components/screens/Final/Final";
import { Fullscreen } from "@/components/Fullscreen/Fullscreen";
import { PrototypeCursor } from "@/components/TapCue/PrototypeCursor";
import { RecordPanel } from "@/components/TapCue/RecordPanel";
import { IntroMusicContext, useIntroMusic } from "@/components/IntroPlayback/music";
import { useViewed } from "@/lib/viewed";
import { assetUrl, currentAssetFormat, getAssetFormat } from "@/lib/assetFormat";
import { clearDecoded, isDecoded, slideImages, warmSlides, warmWelcome, whenDecoded } from "@/lib/decodeCache";
import {
  areFontsReady, areLoaded, iconsForSlide, loadFonts, startPreloading, whenIconsKnown, whenLoaded,
} from "@/lib/preloader";
import { scenarios, type ScenarioId } from "@/scenarios";
import styles from "./App.module.css";

type Screen =
  | { name: "welcome" }
  | { name: "player"; scenario: ScenarioId; slide: number }
  | { name: "final"; scenario: ScenarioId };

const TRANSITION_TIMEOUT_MS = 1200;

/**
 * Состояние в адресе: «#small/3» — слайд 3 сценария, «#small/final» — финал, пусто — выбор сегмента.
 * Перезагрузка возвращает на то же место, а на нужный экран можно дать прямую ссылку.
 */
function toHash(screen: Screen) {
  if (screen.name === "player") return `#${screen.scenario}/${screen.slide + 1}`;
  if (screen.name === "final") return `#${screen.scenario}/final`;
  return "";
}

function fromHash(hash: string): Screen {
  const [id, step] = hash.replace(/^#/, "").split("/");
  if (!(id in scenarios)) return { name: "welcome" };
  const scenario = id as ScenarioId;
  if (step === "final") return { name: "final", scenario };
  const n = Number(step);
  const count = scenarios[scenario].slides.length;
  return { name: "player", scenario, slide: Number.isInteger(n) ? Math.min(Math.max(n, 1), count) - 1 : 0 };
}

/**
 * Оболочка демо: выбор сегмента → плеер → финал.
 * Всё живёт на одной странице, поэтому полноэкранный режим не сбрасывается.
 * Плееры: 3 (`/`, основной) — интерфейс на всю ширину и полоса с кнопками снизу (PlayerStrip);
 * 1 (`/v1/`) — ноутбук с кнопками и карточкой персоны (Player);
 * 2 (`/v2/`) — без кнопок, интерфейс на весь экран, листание касанием (PlayerV2).
 */
export function App({ version = 3 }: { version?: 1 | 2 | 3 }) {
  const [screen, setScreen] = useState<Screen>({ name: "welcome" });
  const currentScreen = useRef(screen);
  const pending = useRef<symbol | null>(null);

  // Переход: хэш меняем через location.replace (без новой записи в истории).
  // history.replaceState не годится: Next.js перехватывает его и чуть позже
  // записывает в адрес свою копию URL, затирая хэш, который успели поменять.
  const go = useCallback((next: Screen) => {
    pending.current = null;
    currentScreen.current = next;
    setScreen(next);
    const hash = toHash(next) || "#";
    if (hash !== (window.location.hash || "#")) window.location.replace(hash);
  }, []);
  const { viewed, markViewed } = useViewed();
  // Чёрная шторка после раскрытия карточки: плеер проявляется из цвета карточки
  const [curtain, setCurtain] = useState(false);

  // Экран из адреса — после гидратации (статический HTML всегда начинается с выбора сегмента)
  useEffect(() => {
    const restore = () => {
      const { hash } = window.location;
      if ((hash || "#") !== (toHash(currentScreen.current) || "#")) go(fromHash(hash));
    };
    restore();
    window.addEventListener("hashchange", restore);
    window.addEventListener("popstate", restore);
    return () => {
      pending.current = null;
      window.removeEventListener("hashchange", restore);
      window.removeEventListener("popstate", restore);
    };
  }, [go]);


  useEffect(() => startPreloading(), []);
  useEffect(() => () => clearDecoded(), []);
  useEffect(() => {
    if (screen.name === "player") warmSlides(scenarios[screen.scenario].slides, screen.slide);
    else if (screen.name === "welcome") warmWelcome([scenarios.small.slides[0], scenarios.large.slides[0]]);
    else clearDecoded();
  }, [screen]);

  const goToSlide = useCallback((target: Extract<Screen, { name: "player" }>) => {
    if (pending.current || currentScreen.current !== screen) return;
    const slide = scenarios[target.scenario].slides[target.slide];
    const names = slideImages(slide);
    const format = currentAssetFormat();
    const icons = iconsForSlide(names);
    if (format && icons && areLoaded([...names.map((name) => assetUrl(name, format)), ...icons])
      && isDecoded(slide) && areFontsReady()) {
      go(target);
      return;
    }

    const id = Symbol();
    pending.current = id;
    const finish = () => {
      window.clearTimeout(timer);
      if (pending.current === id) go(target);
    };
    const timer = window.setTimeout(finish, TRANSITION_TIMEOUT_MS);
    const fetchImages = getAssetFormat().then((selected) => {
      const urls = names.map((name) => assetUrl(name, selected));
      return whenLoaded(icons ? [...urls, ...icons] : urls, TRANSITION_TIMEOUT_MS);
    });
    const fetchIcons = icons ? undefined : whenIconsKnown(names).then((urls) => whenLoaded(urls, TRANSITION_TIMEOUT_MS));
    void Promise.all([fetchImages, fetchIcons, whenDecoded(slide, TRANSITION_TIMEOUT_MS), loadFonts()]).then(finish, finish);
  }, [go, screen]);

  const scenarioId = screen.name === "player" ? screen.scenario : null;
  const slideIndex = screen.name === "player" ? screen.slide : 0;
  const music = useIntroMusic(scenarioId, scenarioId ? scenarios[scenarioId].slides[slideIndex]?.introMusic : undefined);

  const next = useCallback(() => {
    if (!scenarioId || pending.current || currentScreen.current !== screen) return;
    if (slideIndex >= scenarios[scenarioId].slides.length - 1) {
      markViewed(scenarioId);
      go({ name: "final", scenario: scenarioId });
    } else {
      goToSlide({ name: "player", scenario: scenarioId, slide: slideIndex + 1 });
    }
  }, [scenarioId, slideIndex, screen, markViewed, go, goToSlide]);

  const prev = useCallback(() => {
    if (!scenarioId || pending.current || currentScreen.current !== screen) return;
    if (slideIndex === 0) go({ name: "welcome" });
    else goToSlide({ name: "player", scenario: scenarioId, slide: slideIndex - 1 });
  }, [scenarioId, slideIndex, screen, go, goToSlide]);

  /** «Заново» — на самый первый экран, к выбору сегмента */
  const restart = () => {
    if (screen.name !== "welcome") go({ name: "welcome" });
  };

  let view;
  switch (screen.name) {
    case "welcome":
      view = (
        <Welcome
          viewed={viewed}
          onSelect={(scenario) => {
            setCurtain(true);
            goToSlide({ name: "player", scenario, slide: 0 });
          }}
        />
      );
      break;

    case "player":
      view =
        version === 3 ? (
          <PlayerStrip
            scenario={scenarios[screen.scenario]}
            index={screen.slide}
            onNext={next}
            onPrev={prev}
            onRestart={restart}
          />
        ) : version === 2 ? (
          <PlayerV2 scenario={scenarios[screen.scenario]} index={screen.slide} onNext={next} onPrev={prev} />
        ) : (
          <Player
            scenario={scenarios[screen.scenario]}
            index={screen.slide}
            onNext={next}
            onPrev={prev}
            onRestart={restart}
            persona={scenarios[screen.scenario].slides[screen.slide]?.persona}
          />
        );
      break;

    case "final":
      view = (
        // на финале — только «На Главную»: без сброса прототипа и полноэкранного режима в углу
        <Final onHome={() => go({ name: "welcome" })} />
      );
      break;
  }

  return (
    <>
      <IntroMusicContext value={music}>{view}</IntroMusicContext>
      {curtain && screen.name === "player" ? (
        <div className={styles.curtain} aria-hidden onAnimationEnd={() => setCurtain(false)} />
      ) : null}
      {/* кнопку «На весь экран» убрали везде — остаётся только подсказка «Esc», если режим включён */}
      <Fullscreen corner={false} />
      {/* ?record — запись движений мыши для курсора (TapCue/cursorRecord) */}
      <PrototypeCursor screen={toHash(screen)} />
      <RecordPanel />
    </>
  );
}
