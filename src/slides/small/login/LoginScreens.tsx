"use client";

import { useEffect, useState } from "react";
import type { SlideProps } from "@/scenarios";
import { LoginPage } from "./LoginPage";
import { LoginGradient } from "./LoginGradient";

/** Экран 1 (Figma 6854:676389): страница входа, градиент плавно поднимается снизу */
export function LoginIntro({ active }: SlideProps) {
  return <LoginPage gradient={<LoginGradient rise={active} />} />;
}

/** Сколько галочка держится на экране, прежде чем сценарий пойдёт дальше, мс */
const HOLD_CHECK_MS = 650;

/**
 * Экран 2: после нажатия «Войти по биометрии» глиф Face ID в плитке проигрывает
 * анимацию iOS — рамка смыкается в круг, внутри рисуется галочка. Галочка остаётся,
 * и через мгновение сценарий сам переходит дальше.
 * Модалка «Вход» (LoginModal, Figma 6620:59399) пока скрыта.
 */
export function LoginFaceId({ active, onDone }: SlideProps) {
  const [scanned, setScanned] = useState(false);
  useEffect(() => {
    if (!scanned || !active) return;
    const id = window.setTimeout(onDone, HOLD_CHECK_MS);
    return () => window.clearTimeout(id);
  }, [scanned, active, onDone]);
  return <LoginPage gradient={<LoginGradient />} scan={active} scanned={scanned} onScanned={() => setScanned(true)} />;
}

/** Итог экрана 2 без анимации — неподвижная подложка под интро-видео */
export function LoginFaceIdDone() {
  return <LoginPage gradient={<LoginGradient />} scanned />;
}
