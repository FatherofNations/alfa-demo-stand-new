"use client";

/* eslint-disable @next/next/no-img-element -- локальные SVG и PNG в нативных <img> */
import type { CSSProperties } from "react";
import { asset } from "@/lib/basePath";
import s from "./ChatWizard.module.css";

/**
 * Пошаговая форма ассистента («Уточняю данные», «Выберите банк»; Figma 7376:158275, 7363:176953):
 * вырастает из поля ввода, в шапке — шаг и кольцо прогресса, ниже вопрос и варианты
 * (метки или радиокнопки), внизу поле с кнопкой. Ленте чата над ней нужен отступ —
 * класс `wizardShell` (или `wizardShellShort` для шага с радиокнопками) на AssistantShell.
 */

export type WizardOption = {
  label: string;
  /** Картинка слева в метке — например, логотип банка (20×20, круглый) */
  icon?: string;
  /** Иконка календаря у «Выбрать период» */
  calendar?: boolean;
};

export type WizardStep = {
  /** Подпись в шапке до «Шаг N из M» */
  label: string;
  title: string;
  options: WizardOption[];
  /** Какой вариант выбирает курсор */
  pick: number;
  submit: string;
  /** Кнопка «назад» в шапке */
  back?: boolean;
  /** Варианты — радиокнопки в строку вместо меток */
  radio?: boolean;
  placeholder?: string;
};

/** Отступ ленты чата над открытой формой — для шага */
export const wizardShell = (step: WizardStep) => (step.radio ? s.shellShort : s.shell);

/** Окружность кольца прогресса (r 6.5) */
const RING = 2 * Math.PI * 6.5;

export function ChatWizard({
  steps,
  state,
  step,
  picked,
}: {
  steps: WizardStep[];
  state: "closed" | "open" | "closing";
  step: number;
  picked: boolean;
}) {
  const current = steps[step];
  const { label, title, options, pick, submit, back, radio, placeholder = "Введите свой вариант" } = current;
  return (
    <div
      className={s.form}
      data-state={state}
      data-short={radio || undefined}
      aria-hidden={state === "closed" || undefined}
    >
      <div className={s.glow} />
      <div className={s.card}>
        <div className={s.body}>
          <div className={s.head}>
            <span className={s.button} data-hidden={!back || undefined}>
              <img src={asset("/svg/ksb/chevron-left-16.svg")} alt="" width={16} height={16} draggable={false} />
            </span>
            <svg className={s.ring} viewBox="0 0 16 16" aria-hidden>
              <circle cx="8" cy="8" r="6.5" className={s.ringTrack} />
              <circle
                cx="8"
                cy="8"
                r="6.5"
                className={s.ringValue}
                strokeDasharray={RING}
                strokeDashoffset={RING * (1 - (step + 1) / steps.length)}
              />
            </svg>
            <span className={s.label}>
              {label}. Шаг {step + 1} из {steps.length}
            </span>
            <span className={`${s.button} ${s.close}`}>
              <img src={asset("/svg/ksb/cross-16.svg")} alt="" width={16} height={16} draggable={false} />
            </span>
          </div>
          <div key={step} className={s.step}>
            <h3 className={s.title}>{title}</h3>
            <div className={radio ? s.radios : s.tags}>
              {options.map((option, i) =>
                radio ? (
                  <span key={option.label} className={s.radio} data-wizard-option={i} data-on={(picked && i === pick) || undefined}>
                    <i className={s.radioMark} />
                    {option.label}
                  </span>
                ) : (
                  <span
                    key={option.label}
                    className={s.tag}
                    data-wizard-option={i}
                    data-on={(picked && i === pick) || undefined}
                    data-icon={option.icon ? "" : undefined}
                    style={{ "--i": i } as CSSProperties}
                  >
                    {option.icon && <img className={s.tagIcon} src={asset(option.icon)} alt="" width={20} height={20} draggable={false} />}
                    {option.calendar && (
                      <img src={asset("/svg/ksb/calendar-dark-16.svg")} alt="" width={16} height={16} draggable={false} />
                    )}
                    {option.label}
                  </span>
                ),
              )}
            </div>
          </div>
        </div>
        <div className={s.field}>
          <span className={s.placeholder}>{placeholder}</span>
          <span className={s.submit} data-wizard-next="">
            {submit}
            <img src={asset("/svg/ksb/chevron-right-16-white.svg")} alt="" width={16} height={16} draggable={false} />
          </span>
        </div>
      </div>
    </div>
  );
}
