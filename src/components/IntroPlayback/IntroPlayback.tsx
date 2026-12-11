"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { asset } from "@/lib/basePath";

export function IntroIcon({ path, className, track }: { path: string; className: string; track?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={asset(path)} className={className} data-track={track} alt="" draggable={false} />;
}

export function LetterTitle({ children, className, from, until }: {
  children: string; className: string; from: number; until: number;
}) {
  return (
    <h1 className={className} aria-label={children} data-track="letter-title" data-out={until}>
      {Array.from(children, (letter, index) => (
        <span key={index} aria-hidden="true" data-in={from + index * 0.023} data-speed="0.36">
          {letter}
        </span>
      ))}
    </h1>
  );
}

export function IntroPlayback({ children, className, onDone, timeline, scene = true }: {
  children: ReactNode;
  className: string;
  onDone: () => void;
  timeline: (stage: HTMLElement, reduced: boolean, done: () => void) => () => void;
  scene?: string | true;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);

  useLayoutEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useLayoutEffect(() => {
    if (stage.current) return timeline(stage.current, reducedMotion(), () => done.current());
  }, [timeline]);

  return <div ref={stage} className={className} data-intro-scene={scene}>{children}</div>;
}
