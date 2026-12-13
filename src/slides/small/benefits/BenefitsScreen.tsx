"use client";

import type { SlideProps } from "@/scenarios";
import { AssistantChat } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import { POINTS_STEPS, POINTS_THREADS } from "@/slides/small/assistant/PointsScreen";
import { BenefitsPage } from "./BenefitsPage";
import { AFTER_EXCHANGE } from "./exchange";
import { RublesModal } from "./RublesModal";
import s from "./BenefitsScreen.module.css";

/**
 * «Как менять баллы на рубли», экран 6: по ссылке «Альфа-Выгодно» в ответе (касание на экране 5) Альфа-Интеллект закрывается,
 * под ним — раздел «Альфа-Выгодно», куда ассистент и отправил. То же обратное движение,
 * что на экране 15: панель уходит вниз, шапка перелетает на место, меню и контент подъезжают.
 */
export function BenefitsScreen({ active }: SlideProps) {
  return (
    <AssistantRise reverse active={active} from={<BenefitsPage intro={active} />}>
      <AssistantShell threads={POINTS_THREADS}>
        <AssistantChat history={POINTS_STEPS} steps={[]} active={false} />
      </AssistantShell>
    </AssistantRise>
  );
}

/** «Как менять баллы на рубли»: по «Получить рубли» справа выезжает панель обмена */
export function RublesForm() {
  return (
    <div className={s.page}>
      <BenefitsPage />
      <RublesModal state="form" className={s.enter} />
    </div>
  );
}

/** Обмен прошёл — в панели подтверждение, на странице уже обновились оба остатка. */
export function RublesDone() {
  return (
    <div className={s.page}>
      <BenefitsPage balance={AFTER_EXCHANGE} />
      <RublesModal state="done" />
    </div>
  );
}
