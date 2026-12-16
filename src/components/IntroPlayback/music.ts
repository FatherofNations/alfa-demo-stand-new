import { createContext } from "react";
import type { ScenarioId, Slide } from "@/scenarios";
import type { ScenePlayback } from "./timeline";

export const IntroMusicContext = createContext<((scene: ScenePlayback) => void) | null>(null);

// Вход в ММБ и КСБ без музыки. Сохраняем интерфейс для экрана входа и плееров.
export const armIntroMusic = () => undefined;
export const useIntroMusic: (scenario: ScenarioId | null, phase: Slide["introMusic"]) => null = () => null;
