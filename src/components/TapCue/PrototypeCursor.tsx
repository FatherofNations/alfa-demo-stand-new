"use client";

import { useLayoutEffect, useRef } from "react";
import { activeSlide } from "./cursorRecord";
import { mountCursor, prototypeCursor } from "./cursorMotion";

export function PrototypeCursor({ screen }: { screen: string }) {
  const stage = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => mountCursor(stage.current!), []);
  useLayoutEffect(() => {
    const cursor = prototypeCursor();
    const page = activeSlide()?.querySelector<HTMLElement>("[data-page-frame]");
    const fit = () => cursor?.fit(page);
    fit();
    const observer = new ResizeObserver(fit);
    if (page) observer.observe(page);
    const resize = () => cursor?.requestFit(page);
    window.addEventListener("resize", resize);
    // В первой оболочке экран при входе вместе с ноутбуком поднимается на 56 px.
    const device = page?.closest('[aria-roledescription="карусель"]')?.parentElement;
    const finish = (event: AnimationEvent) => { if (event.target === device) fit(); };
    device?.addEventListener("animationend", finish);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", resize);
      device?.removeEventListener("animationend", finish);
      cursor?.leaveScreen();
    };
  }, [screen]);
  return <div ref={stage} data-prototype-cursor="" aria-hidden="true"
    style={{ position: "fixed", inset: 0, transformOrigin: "0 0", pointerEvents: "none", zIndex: 1000 }} />;
}
