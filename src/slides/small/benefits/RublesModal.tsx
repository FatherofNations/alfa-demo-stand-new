"use client";

import { useEffect, useRef, useState } from "react";
import { Picture } from "@/components/Picture/Picture";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { asset } from "@/lib/basePath";
import { Confetti } from "../Confetti";
import { EXCHANGE_AMOUNT } from "./exchange";
import s from "./RublesModal.module.css";

function Icon({ path, width, height = width }: { path: string; width: number; height?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={asset(`/svg/${path}.svg`)} alt="" width={width} height={height} draggable={false} />
  );
}

/**
 * Иллюстрация «карты + монета + курсор» (Figma 6848:511738) слегка «дышит»: бесшовный луп Higgsfield
 * (Seedance; первый и последний кадр — сама композиция), по глянцу пробегает блик.
 * Ролик снят на чисто белом и наложен умножением — белое исчезает, и он ложится на градиент
 * модалки как прозрачный (прозрачное видео Safari на iPad не умеет). Пока ролик не заиграл
 * (или если не загрузился / выключена анимация) — видна статичная картинка; первый кадр лупа
 * с ней совпадает, поэтому подмены не видно.
 */
function CardLoop() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const v = video.current;
    if (!v || reducedMotion()) return;
    const on = () => setPlaying(true);
    const off = () => setPlaying(false);
    v.addEventListener("playing", on);
    v.addEventListener("error", off);
    void v.play().catch(off);
    return () => {
      v.removeEventListener("playing", on);
      v.removeEventListener("error", off);
      v.pause();
    };
  }, []);
  return (
    <div className={s.cardFrame} data-node-id="6848:511738" data-playing={playing || undefined}>
      <Picture name="benefits/rubles-card" className={`${s.cardImage} ${s.cardShadow}`} />
      <Picture name="benefits/rubles-card" className={s.cardImage} />
      <video
        ref={video}
        className={s.cardVideo}
        src={asset("/video/rubles-loop.mp4")}
        muted
        loop
        playsInline
        preload="auto"
        disablePictureInPicture
        aria-hidden="true"
      />
    </div>
  );
}

function RublesForm() {
  return (
    <div className={s.form} data-modal-state="form">
      <div className={s.formBody}>
        <div className={s.intro}>
          <CardLoop />
          <h2 className={s.formTitle}>Получить рубли</h2>
          <p>Зачисляется на основной счёт и облагается налогом как доход</p>
        </div>
        <div className={s.store} data-node-id="6848:511744">
          <Picture name="benefits/rubles-store" className={s.storeImage} />
          <span className={s.storeText}>Баллы можно потратить ещё и на витрине</span>
          <span className={s.storeChevron}>
            <Icon path="benefits/rubles-chevron-right" width={24} />
          </span>
        </div>
        <section className={s.amount} data-node-id="6848:511746">
          <h3 className={s.sectionTitle}>Сумма</h3>
          <p className={s.limit}>В декабре можно получить ещё <strong>{EXCHANGE_AMOUNT} ₽</strong></p>
          <div className={s.field} data-node-id="6848:511751">
            <span>{EXCHANGE_AMOUNT}</span>
            <span className={s.stepper} aria-hidden="true">
              <Icon path="benefits/rubles-minus" width={24} />
              <span className={s.stepperDivider} />
              <Icon path="benefits/rubles-plus" width={24} />
            </span>
          </div>
          <p className={s.hint}>От 3&#8239;000, кратно 1&#8239;000. 1 балл = 1 ₽</p>
        </section>
        <div className={s.details} data-node-id="6848:511753">
          <h3 className={s.sectionTitle}>Как это работает</h3>
          <span className={s.detailsChevron}>
            <Icon path="benefits/rubles-chevron-down" width={24} />
          </span>
        </div>
      </div>
      <div className={s.footer} data-node-id="6848:511773">
        <span className={s.submit} data-rubles="submit">Получить</span>
      </div>
    </div>
  );
}

function SuccessConfetti() {
  const burst = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!burst.current || reducedMotion()) return;
    const animations = Array.from(burst.current.children, (piece, i) => {
      // Два веера из-за галочки. В центре бумажки гаснут выше заголовка.
      const side = i % 2 ? 1 : -1;
      const reach = 20 + (i * 70) % 229;
      const lift = 88 + (i * 67) % 157;
      const drop = reach < 130 ? 34 : reach < 222 ? 94 : 200;
      const frames = Array.from({ length: 21 }, (_, frame) => {
        const t = frame / 20;
        const x = side * reach * (1 - (1 - t) ** 3) + 16 * t * Math.sin(i + 10 * t);
        const y = drop * t * t - 4 * lift * t * (1 - t);
        const spin = side * (i * 37 + (240 + (i * 47) % 360) * t);
        const flip = Math.cos(i + t * (7 + i % 6));
        return {
          transform: `translate(${x}rem, ${y}rem) rotate(${spin}deg) scaleX(${flip})`,
          opacity: Math.min(1, t * 10, (1 - t) * 3),
        };
      });
      return piece.animate(frames, { delay: 150 + (i * 17) % 110, duration: 1180 + (i * 71) % 400 });
    });
    return () => animations.forEach((animation) => animation.cancel());
  }, []);
  return <Confetti ref={burst} className={s.confetti} count={48} />;
}

function RublesDone() {
  return (
    <div className={s.done} data-modal-state="done" data-node-id="6848:513482">
      <span className={s.success}>
        <SuccessConfetti />
        <Icon path="benefits/rubles-success" width={72} />
      </span>
      <h2 className={s.sectionTitle}>Получено {EXCHANGE_AMOUNT} ₽</h2>
      <p className={s.doneNote}>Деньги поступят на счёт сразу, редко — в течение дня</p>
      <span className={s.allOffers} data-rubles="all" data-node-id="6848:512008">На Главную</span>
    </div>
  );
}

export function RublesModal({ className, state }: { className?: string; state: "form" | "done" }) {
  return (
    <div className={className ? `${s.root} ${className}` : s.root}>
      <div className={s.shade} data-modal-part="shade" aria-hidden="true" />
      <div className={s.panel} data-modal-part="panel">
        {state === "form" ? <RublesForm /> : <RublesDone />}
        <div className={s.toolbar}>
          {state === "form" && (
            <span className={s.back}>
              <Icon path="benefits/rubles-back" width={24} />
              Назад
            </span>
          )}
          <span className={s.close}>
            <Icon path="benefits/rubles-close" width={24} />
          </span>
        </div>
      </div>
    </div>
  );
}
