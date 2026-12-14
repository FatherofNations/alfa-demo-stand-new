"use client";

import type { SlideProps } from "@/scenarios";
import { FeedbackCard, FeedbackResult, type FeedbackStage } from "@/components/FeedbackCard/FeedbackCard";
import { Picture } from "@/components/Picture/Picture";
import { Entrance } from "@/components/motion/Entrance";
import { HOME_SALARY, HomeDashboard } from "@/slides/small/home/HomeDashboard";
import { AFTER_EXCHANGE } from "../benefits/exchange";
import { LiveAssistant } from "@/components/AssistantCharacter/LiveAssistant";
import s from "./FeedbackScreens.module.css";

/** Отзыв об обмене баллов поверх главной. После отправки карточка уходит в шарик. */
function Screen({ stage, active, onDone }: SlideProps & { stage: FeedbackStage }) {
  const first = stage === "rate";
  const home = <HomeDashboard notice={HOME_SALARY} balance={AFTER_EXCHANGE} />;
  return (
    <div className={s.page} data-stage={stage}>
      {first ? <Entrance>{home}</Entrance> : home}
      <div className={s.wash} data-in={first || undefined}>
        <Picture name="feedback/wash" className={s.washImg} />
      </div>
      {stage === "sent" ? (
        <FeedbackResult segment="small" active={active} onChat={onDone} />
      ) : (
        <FeedbackCard segment="small" stage={stage} active={active} />
      )}
      <Orb enter={first} />
    </div>
  );
}

/**
 * Шарик Альфа-Интеллекта (Figma «Шарик», 149×149), наполовину за нижним краем — тот же живой
 * шарик с глазами, что в первом входе; смотрит вверх-вправо, на карточку отзыва
 */
function Orb({ enter }: { enter: boolean }) {
  return (
    <div className={s.orb} data-in={enter || undefined} aria-hidden>
      <LiveAssistant className={s.orbLive} gaze={[14, -10]} />
    </div>
  );
}

export const FeedbackRate = (props: SlideProps) => <Screen stage="rate" {...props} />;
export const FeedbackComment = (props: SlideProps) => <Screen stage="comment" {...props} />;
export const FeedbackSent = (props: SlideProps) => <Screen stage="sent" {...props} />;
