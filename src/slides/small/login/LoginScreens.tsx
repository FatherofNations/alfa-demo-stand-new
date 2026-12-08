"use client";

import { useId } from "react";
import type { SlideProps } from "@/scenarios";
import { LoginPage } from "./LoginPage";
import { LoginModal } from "./LoginModal";
import { LoginGradient } from "./LoginGradient";
import { TouchIdIcon } from "./TouchIdIcon";
import styles from "./LoginScreens.module.css";

/** Экран 1 (Figma 6610:610835): страница входа, градиент плавно поднимается снизу */
export function LoginIntro({ active }: SlideProps) {
  return <LoginPage buttonLabel="Войти по лицу" gradient={<LoginGradient rise={active} />} />;
}

/**
 * Отпечаток в модалке: серый, поверх — розовая копия, которая «заполняется» снизу вверх
 * (маска с мягким краем), затем короткий отклик — как при успешном Touch ID.
 */
function TouchId() {
  const id = `touchid-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <div className={styles.touch}>
      <TouchIdIcon fill="#E3E5E7" />
      <div className={styles.touchFill}>
        <TouchIdIcon
          fill={`url(#${id})`}
          defs={
            <linearGradient id={id} x1="32" y1="0" x2="32" y2="64" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FF48C9" />
              <stop offset="1" stopColor="#FF1418" />
            </linearGradient>
          }
        />
      </div>
    </div>
  );
}

/** Экран 2 (Figma 6620:59399): затемнение и модалка «Вход», отпечаток заливается розовым */
export function LoginTouchId() {
  return (
    <LoginPage buttonLabel="Войти по отпечатку" gradient={<LoginGradient />}>
      <div className={styles.dim} aria-hidden />
      <LoginModal className={styles.modal} icon={<TouchId />} />
    </LoginPage>
  );
}
