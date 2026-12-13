"use client";

import type { SlideProps } from "@/scenarios";
import { Picture } from "@/components/Picture/Picture";
import { asset } from "@/lib/basePath";
import { useEffect, useRef } from "react";
import { useLater } from "@/components/motion/Camera";
import { parkKeptCursor } from "@/components/TapCue/tapCue";
import { ExpertDashboard } from "./ExpertDashboard";
import s from "./Multibank.module.css";

function BankDialog({ open, park = false }: { open: boolean; park?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  // курсор после клика по «По банкам» остаётся на месте и лёг бы на заголовок окна — отъезжает вбок
  useEffect(() => {
    if (!park || !open || !ref.current) return;
    const el = ref.current;
    const id = requestAnimationFrame(() => parkKeptCursor(el));
    return () => cancelAnimationFrame(id);
  }, [open, park]);
  return (
    <div className={s.overlay} data-open={open} inert={!open}>
      <section ref={ref} className={s.dialog} role="dialog" aria-modal="true" aria-labelledby="multibank-title" data-node-id="7276:461641">
        <span className={s.close} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={asset("/svg/ksb/bank-dialog-close.svg")} width={16} height={16} alt="" />
        </span>
        <Picture name="ksb-expert/bank-modal" className={s.banks} />
        <h1 id="multibank-title">Все счета в одном банке</h1>
        <p>Покажем остатки, обороты<br />и историю платежей</p>
        <button type="button" className={s.connect} data-bank-connect="">Подключить</button>
      </section>
    </div>
  );
}

export function MultibankDialog({ active }: SlideProps) {
  const open = useLater(active, 40);
  return <ExpertDashboard><BankDialog open={open} park /></ExpertDashboard>;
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
