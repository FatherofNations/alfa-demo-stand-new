import type manifest from "./assets-manifest.json";
import { BASE_PATH } from "@/lib/basePath";

export type AssetName = keyof typeof manifest;
export type AssetFormat = "avif" | "webp";

export function assetUrl(name: AssetName, format: AssetFormat) {
  return `${BASE_PATH}/assets/${name}.${format}`;
}

/** 1×1 AVIF: проверяем, умеет ли браузер его декодировать (как и <picture>). */
const AVIF_PROBE =
  "data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAAA+gABAAAAAAAAAB0AAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABhdjAxAAAAAA5waXRtAAAAAAABAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAAlbWRhdBIACgc4AAaQENBpMhAZQmMEwAA0AACQQM6Xt10S";

let avifSupport: Promise<boolean> | undefined;
let format: AssetFormat | undefined;

export function supportsAvif() {
  avifSupport ??= new Promise<boolean>((resolve) => {
    const img = new Image();
    const finish = (supported: boolean) => {
      format = supported ? "avif" : "webp";
      resolve(supported);
    };
    img.onload = () => finish(img.width > 0);
    img.onerror = () => finish(false);
    img.src = AVIF_PROBE;
  });
  return avifSupport;
}

export function currentAssetFormat() {
  return format;
}

export async function getAssetFormat(): Promise<AssetFormat> {
  return (await supportsAvif()) ? "avif" : "webp";
}
