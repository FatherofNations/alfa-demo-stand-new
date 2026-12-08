"use client";

import type { SlideProps } from "@/scenarios";
import { AssistantChat } from "@/components/assistant/AssistantChat";
import { AssistantRise } from "@/components/assistant/AssistantRise";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import { POINTS_STEPS, POINTS_THREADS } from "@/slides/small/assistant/PointsScreen";
import { BenefitsPage } from "./BenefitsPage";

/**
 * «Как менять баллы на рубли», экран 6: по ссылке «Альфа-Выгодно» в ответе (касание на экране 5) Альфа-Интеллект закрывается,
 * под ним — раздел «Альфа-Выгодно», куда ассистент и отправил. То же обратное движение,
 * что на экране 15: панель уходит вниз, шапка перелетает на место, меню и контент подъезжают.
 */
export function BenefitsScreen({ active }: SlideProps) {
  return (
    <AssistantRise reverse active={active} from={<BenefitsPage />}>
      <AssistantShell threads={POINTS_THREADS}>
        <AssistantChat history={POINTS_STEPS} steps={[]} active={false} />
      </AssistantShell>
    </AssistantRise>
  );
}
