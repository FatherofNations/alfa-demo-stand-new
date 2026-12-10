import { asset } from "@/lib/basePath";
import { NEUTRAL_EYES } from "./eyes";
import styles from "./AssistantCharacter.module.css";

export const ASSISTANT_SURFACE = "/svg/assistant/character-surface.svg";

export function AssistantSurface() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={styles.surface} src={asset(ASSISTANT_SURFACE)} alt="" draggable={false} />;
}

export function AssistantFace() {
  return (
    <div className={styles.face} data-track="assistant-face">
      <svg className={styles.layer} viewBox="0 0 200 200" fill="white">
        <g data-projected-eyes>
          {NEUTRAL_EYES.map((path) => <path key={path} d={path} />)}
        </g>
      </svg>
      <svg className={styles.layer} data-logo-morph viewBox="280 280 560 560" fill="white" opacity="0">
        <path />
        <path />
      </svg>
    </div>
  );
}
