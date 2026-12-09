import { Picture } from "@/components/Picture/Picture";
import styles from "./LoginScreens.module.css";

/**
 * Градиент из размытых эллипсов (Figma 6854:676390), запечён в картинку —
 * scripts/figma/bake-login-gradient.mjs. Картинка шире кадра снизу, поэтому
 * при подъёме не видно обреза. `rise` — плавно выезжает снизу (экран 1).
 */
export function LoginGradient({ rise }: { rise?: boolean }) {
  return (
    <div className={styles.gradient} data-rise={rise || undefined} aria-hidden>
      <Picture name="login/gradient" className={styles.gradientImage} priority />
    </div>
  );
}
