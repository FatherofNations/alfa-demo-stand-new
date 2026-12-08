/* eslint-disable @next/next/no-img-element -- Local SVG icons use native img elements. */
import type { CSSProperties, ReactNode } from "react";
import { Picture } from "@/components/Picture/Picture";
import styles from "./FeedbackCard.module.css";
import { asset } from "@/lib/basePath";

type PartProps = {
  className?: string;
  style?: CSSProperties;
};

type ContentProps = PartProps & { children: ReactNode };
type RatingProps = PartProps & { filled: number };

function partClass(base: string, extra?: string) {
  return extra ? `${base} ${extra}` : base;
}

export function Card({ children, className, style }: ContentProps) {
  return (
    <div className={partClass(styles.card, className)} style={style} data-fb="card">
      {children}
    </div>
  );
}

export function Head({ children, className, style }: ContentProps) {
  return (
    <div className={partClass(styles.head, className)} style={style} data-fb="head">
      {children}
    </div>
  );
}

export function Notice({
  icon,
  title,
  text,
  closable,
  className,
  style,
}: PartProps & {
  icon: "sparkles" | "hand" | "neuro";
  title: string;
  text: string;
  closable?: boolean;
}) {
  return (
    <div
      className={partClass(styles.notice, className)}
      style={style}
      data-fb="notice"
      data-icon={icon}
    >
      <div className={styles.noticeBadge}>
        {icon === "neuro" ? (
          <div className={styles.neuroIcon}>
            <img src={asset("/svg/feedback/neuro.svg")} alt="" width={20} height={20} draggable={false} />
          </div>
        ) : (
          <Picture
            name={icon === "hand" ? "feedback/writing-hand" : "feedback/sparkles"}
            className={styles.icon}
          />
        )}
      </div>
      <div className={styles.noticeCopy}>
        <div className={styles.title}>{title}</div>
        <div>{text}</div>
      </div>
      {closable && (
        <span className={styles.close} data-fb="close">
          <img className={styles.icon} src={asset("/svg/feedback/cross.svg")} alt="" width={24} height={24} draggable={false} />
        </span>
      )}
    </div>
  );
}

export function Stars({ filled, className, style }: RatingProps) {
  return (
    <div className={partClass(styles.stars, className)} style={style} data-fb="stars">
      {[0, 1, 2, 3, 4].map((i) => (
        <span className={styles.star} data-star={i} key={i}>
          <img
            src={asset(i < filled ? "/svg/feedback/star.svg" : "/svg/feedback/star-line.svg")}
            alt=""
            width={16.84}
            height={16.04}
            draggable={false}
          />
        </span>
      ))}
    </div>
  );
}

export function StarsBubble({ filled, className, style }: RatingProps) {
  return (
    <div className={partClass(styles.starsBubble, className)} style={style} data-fb="stars-bubble">
      <div className={styles.bubble}>
        <Stars filled={filled} className={styles.bubbleStars} />
      </div>
    </div>
  );
}

export function ReplyInput({
  value,
  placeholder,
  className,
  style,
}: PartProps & { value?: string; placeholder: string }) {
  return (
    <div className={partClass(styles.replyInput, className)} style={style} data-fb="input">
      <div className={styles.inputRow}>
        <div
          className={partClass(styles.inputText, value ? undefined : styles.placeholder)}
          data-fb="input-text"
        >
          {value || placeholder}
        </div>
      </div>
      <ReplyActions />
    </div>
  );
}

export function ReplyActions({ className, style }: PartProps) {
  return (
    <div className={partClass(styles.replyActions, className)} style={style} data-fb="reply-actions">
      <span className={styles.callback}>
        <span className={styles.checkboxIcon}>
          <img src={asset("/svg/feedback/checkbox.svg")} alt="" width={16} height={16} draggable={false} />
        </span>
        Перезвоните мне
      </span>
      <span className={styles.submit} data-fb="submit">
        Отправить отзыв
      </span>
    </div>
  );
}

export function UserLine({ children, className, style }: ContentProps) {
  return (
    <div className={partClass(styles.userLine, className)} style={style} data-fb="user-line">
      <div className={styles.bubble}>{children}</div>
    </div>
  );
}

export function Answer({ title, children, className, style }: ContentProps & { title: string }) {
  return (
    <div className={partClass(styles.answer, className)} style={style} data-fb="answer">
      <div className={styles.answerBadge}>
        <div className={styles.neuroIcon}>
          <img src={asset("/svg/feedback/neuro.svg")} alt="" width={20} height={20} draggable={false} />
        </div>
      </div>
      <div className={styles.answerCopy}>
        <div className={styles.title}>{title}</div>
        <div className={styles.answerBody}>{children}</div>
      </div>
    </div>
  );
}

export function AnswerFooter({ className, style }: PartProps) {
  return (
    <div className={partClass(styles.footer, className)} style={style} data-fb="footer">
      <div className={styles.reactions}>
        <span>Помогло</span>
        <span>Не помогло</span>
      </div>
      <span className={styles.send}>
        <img className={styles.icon} src={asset("/svg/feedback/arrow-up.svg")} alt="" width={24} height={24} draggable={false} />
      </span>
    </div>
  );
}
