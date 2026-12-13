import type { CursorLabel } from "@/components/CursorLab/cursorView";
import { eyesElement } from "./lottieEyes";
import { CURSOR } from "./cursorConfig";

const CURSOR_GRADIENT = "linear-gradient(90deg, #F03637 0%, #E850A9 100%)";
const HEIGHT = 58;

/** Та же плашка для одиночных кликов, смены ролей и первого входа. */
export function createCursorLabel(): CursorLabel {
  const eyes = eyesElement();
  const label = document.createElement("div");
  // текущая и следующая реплики лежат друг на друге; ширину коробки анимирует setLabel()
  const text = document.createElement("span");
  const name = document.createElement("span");
  const phrase = document.createElement("span");
  Object.assign(text.style, { display: "grid", overflow: "hidden" } satisfies Partial<CSSStyleDeclaration>);
  for (const el of [name, phrase]) Object.assign(el.style, { gridArea: "1 / 1", justifySelf: "start" });
  phrase.style.opacity = "0";
  text.append(name, phrase);
  label.append(eyes.svg, text);
  Object.assign(label.style, {
    position: "absolute",
    top: "0",
    left: "0",
    pointerEvents: "none",
    willChange: "transform, opacity",
    opacity: "0",
    filter: "drop-shadow(0 6rem 14rem rgba(232, 64, 106, 0.28)) drop-shadow(0 2rem 4rem rgba(0, 0, 0, 0.12))",
    display: "flex",
    alignItems: "center",
    gap: "8rem",
    boxSizing: "border-box",
    height: `${HEIGHT}rem`,
    padding: "0 27rem 0 24rem",
    borderRadius: "70rem",
    background: CURSOR_GRADIENT,
    boxShadow: "inset 0 4rem 10rem rgba(255, 255, 255, 0.65), inset 0 -5rem 4rem rgba(223, 254, 85, 0.25)",
    color: "#fff",
    font: "500 16rem/24rem var(--font-ui)",
    letterSpacing: "-0.24rem",
    whiteSpace: "nowrap",
  } satisfies Partial<CSSStyleDeclaration>);
  Object.assign(eyes.svg.style, { width: "28rem", height: "22rem", flex: "none", display: "block" });

  return {
    element: label,
    height: HEIGHT,
    tick: eyes.blink,
    setText: (words, instant) => setLabel({ text, name, phrase }, words, instant),
  };
}

function setLabel(
  parts: { text: HTMLElement; name: HTMLElement; phrase: HTMLElement },
  words: string,
  instant = false,
) {
  for (const el of [parts.text, parts.name, parts.phrase]) el.getAnimations().forEach((a) => a.cancel());
  parts.phrase.textContent = "";
  if (parts.name.textContent === words) return;
  if (instant) {
    parts.name.textContent = words;
    return;
  }
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
  parts.phrase.textContent = words;
  const a = parseFloat(getComputedStyle(parts.name).width) / rem;
  const b = parseFloat(getComputedStyle(parts.phrase).width) / rem;
  const opt: KeyframeAnimationOptions = { duration: CURSOR.say.morph, fill: "both" };
  const grow = parts.text.animate(
    [{ width: `${a}rem`, easing: "cubic-bezier(0.2, 0, 0, 1)" }, { width: `${b}rem` }],
    opt,
  );
  parts.name.animate([{ opacity: 1 }, { opacity: 0, offset: 0.65 }, { opacity: 0 }], opt);
  parts.phrase.animate([{ opacity: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 1 }], opt);
  // доиграло — новая надпись становится основной, анимации больше не нужны
  void grow.finished.then(
    () => {
      parts.name.textContent = words;
      parts.phrase.textContent = "";
      for (const el of [parts.text, parts.name, parts.phrase]) el.getAnimations().forEach((x) => x.cancel());
    },
    () => undefined,
  );
}
