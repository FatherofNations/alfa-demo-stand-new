"use client";

import type { SlideProps } from "@/scenarios";
import { Picture } from "@/components/Picture/Picture";
import { asset } from "@/lib/basePath";
import { useEffect } from "react";
import { useLater } from "@/components/motion/Camera";
import { prototypeCursor } from "@/components/TapCue/cursorMotion";
import { ExpertDashboard } from "./ExpertDashboard";
import s from "./Multibank.module.css";

function BankDialog({ open }: { open: boolean }) {
  return (
    <div className={s.overlay} data-open={open} data-cue-busy={!open || undefined} inert={!open}>
      <section className={s.dialog} role="dialog" aria-modal="true" aria-labelledby="multibank-title" data-node-id="7276:461641">
        <span className={s.close} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={asset("/svg/ksb/bank-dialog-close.svg")} width={16} height={16} alt="" />
        </span>
        <Picture name="ksb-expert/bank-modal" className={s.banks} />
        <h1 id="multibank-title">Все счета в одном банке</h1>
        <p>Покажем остатки, обороты<br />и историю платежей</p>
        <button type="button" className={s.connect} data-bank-connect="" data-cursor-entry="below">Подключить</button>
      </section>
    </div>
  );
}

export function MultibankDialog({ active }: SlideProps) {
  // После отхода стрелки оставляем время прочитать «А если все банки сразу?».
  const fading = useLater(active, 720);
  const open = useLater(active && fading, 140);
  useEffect(() => {
    const cursor = prototypeCursor();
    if (active && fading && cursor?.waiting) cursor.hide(180);
  }, [active, fading]);
  return <ExpertDashboard><BankDialog open={open} /></ExpertDashboard>;
}

export function MultibankConnected({ active }: SlideProps) {
  const closing = useLater(active, 40);
  const connected = useLater(active, 230);
  return (
    <ExpertDashboard view={connected ? "connected" : "preview"}>
      {!connected && <BankDialog open={!closing} />}
    </ExpertDashboard>
  );
}

export function MultibankByBank({ active }: SlideProps) {
  const selected = useLater(active, 70);
  return <ExpertDashboard view={selected ? "banks" : "connected"} bankFocus={selected ? "scroll" : undefined} />;
}
