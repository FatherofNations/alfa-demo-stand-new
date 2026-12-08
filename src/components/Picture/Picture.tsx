import { useSyncExternalStore, type CSSProperties } from "react";
import manifest from "@/lib/assets-manifest.json";
import { assetUrl, currentAssetFormat, getAssetFormat, type AssetName } from "@/lib/assetFormat";

export type { AssetName } from "@/lib/assetFormat";

function subscribeToAssetFormat(notify: () => void) {
  if (currentAssetFormat()) return () => {};
  let subscribed = true;
  void getAssetFormat().then(() => {
    if (subscribed) notify();
  });
  return () => {
    subscribed = false;
  };
}

const serverAssetFormat = () => undefined;

type PictureProps = {
  /** Ключ из assets-manifest.json, например "slides/placeholder" */
  name: AssetName;
  alt?: string;
  className?: string;
  style?: CSSProperties;
  /** Первый экран: грузить сразу и с высоким приоритетом */
  priority?: boolean;
};

/**
 * Растровый ассет из public/assets: AVIF с фоллбэком на WebP.
 * Исходники — 2x, width/height в манифесте — 1x (пиксели макета).
 * Размеры на экране задаёт CSS (className), атрибуты нужны против прыжков вёрстки.
 */
export function Picture({ name, alt = "", className, style, priority }: PictureProps) {
  const format = useSyncExternalStore(subscribeToAssetFormat, currentAssetFormat, serverAssetFormat);
  const { width, height } = manifest[name];
  return (
    <picture>
      <source srcSet={assetUrl(name, "avif")} type="image/avif" />
      <img
        src={assetUrl(name, format ?? "webp")}
        width={width}
        height={height}
        alt={alt}
        className={className}
        style={style}
        loading="eager"
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        draggable={false}
      />
    </picture>
  );
}

