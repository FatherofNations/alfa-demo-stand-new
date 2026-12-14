/* eslint-disable @next/next/no-img-element -- Local SVG exports use native images. */
import type { CSSProperties, ReactNode } from "react";
import styles from "./messages.module.css";
import { asset } from "@/lib/basePath";

type MessageProps = {
  className?: string;
  style?: CSSProperties;
};

type TextProps = MessageProps & { children: ReactNode };

export function DateTag({ children, className = "", style }: TextProps) {
  return (
    <div className={`${styles.tag} ${className}`} style={style} data-msg="tag">
      <span>{children}</span>
    </div>
  );
}

export function UserMessage({
  children,
  time,
  width,
  className = "",
  style,
}: TextProps & { time: string; width?: number }) {
  return (
    <div className={`${styles.user} ${className}`} style={style} data-msg="user">
      <div className={styles.bubble} style={width === undefined ? undefined : { width: `${width}rem` }}>
        <div className={styles.userText}>{children}</div>
        <span className={styles.time}>{time}</span>
      </div>
    </div>
  );
}

export function AssistantMessage({
  children,
  actions = false,
  download,
  className = "",
  style,
}: TextProps & { actions?: boolean; download?: boolean }) {
  return (
    <div className={`${styles.assistant} ${className}`} style={style} data-msg="assistant">
      <AssistantText>{children}</AssistantText>
      {actions && <AssistantActions download={download} />}
    </div>
  );
}

export function AssistantText({
  children,
  first = false,
  className = "",
  style,
}: TextProps & { first?: boolean }) {
  return (
    <div
      className={`${styles.assistantText} ${first ? styles.first : ""} ${className}`}
      style={style}
      data-msg="assistant-text"
    >
      {children}
    </div>
  );
}

const actions = ["copy", "like", "dislike"];

export function AssistantActions({
  download = false,
  className = "",
  style,
}: MessageProps & { download?: boolean }) {
  const icons = download ? [...actions, "download"] : actions;

  return (
    <div className={`${styles.actions} ${className}`} style={style} data-msg="assistant-actions">
      {icons.map((icon) => (
        <img key={icon} src={asset(`/svg/assistant/action-${icon}.svg`)} alt="" width={20} height={20} draggable={false} />
      ))}
    </div>
  );
}

export function Placeholder({
  label,
  height,
  className = "",
  style,
}: MessageProps & { label: string; height: number }) {
  return (
    <div
      className={`${styles.placeholder} ${className}`}
      style={{ height: `${height}rem`, ...style }}
      data-msg="placeholder"
    >
      {label}
    </div>
  );
}

export function Suggestions({
  items,
  group,
  className = "",
  style,
}: MessageProps & { items: readonly string[]; group?: string }) {
  return (
    <ul className={`${styles.suggestions} ${className}`} style={style} data-msg="suggestions" data-suggestions={group}>
      {items.map((item, index) => (
        <li key={index} className={styles.suggestion} data-suggestion={index}>
          <span className={styles.suggestionIcon}>
            <img src={asset("/svg/assistant/suggest-arrow.svg")} alt="" width={20} height={20} draggable={false} />
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function Spacer({ height }: { height: number }) {
  return <div aria-hidden="true" style={{ height: `${height}rem` }} />;
}

/** Ссылка в ответе; `id` — метка data-link, чтобы касание в плеере могло на неё указать */
export function Link({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <span className={styles.link} data-link={id}>
      {children}
    </span>
  );
}
