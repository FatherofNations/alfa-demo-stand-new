import { assetUrl, currentAssetFormat, getAssetFormat, type AssetFormat, type AssetName } from "./assetFormat";
import { slideAssets, type Slide } from "@/scenarios";

const PLAYER_ASSETS: AssetName[] = ["player/background", "player/laptop"];
const FINAL_TABLET: AssetName[] = ["final/background", "final/planet"];
const FINAL_DESKTOP: AssetName[] = ["final/background-desktop", "final/planet-desktop"];

type DecodedImage = {
  image: HTMLImageElement;
  ready: boolean;
  done: Promise<boolean>;
};

const images = new Map<string, DecodedImage>();
let windowAssets = new Set<AssetName>();

export function slideImages(slide: Slide) {
  return [...slideAssets(slide), ...PLAYER_ASSETS];
}

function decode(url: string, retain = true) {
  const cached = images.get(url);
  if (cached) return cached.done;
  const image = new Image();
  image.decoding = "async";
  image.src = url;
  const entry: DecodedImage = {
    image,
    ready: false,
    done: image.decode().then(() => {
      entry.ready = true;
      return true;
    }).catch(() => {
      if (images.get(url) === entry) images.delete(url);
      return false;
    }),
  };
  if (retain) images.set(url, entry);
  return entry.done;
}

function warmWindow(format: AssetFormat) {
  const urls = new Set([...windowAssets].map((name) => assetUrl(name, format)));
  for (const url of images.keys()) if (!urls.has(url)) images.delete(url);
  for (const url of urls) void decode(url);
}

function setWindow(names: AssetName[]) {
  windowAssets = new Set(names);
  const format = currentAssetFormat();
  if (format) warmWindow(format);
  else if (names.length) void getAssetFormat().then(warmWindow);
  else images.clear();
}

export function warmSlides(slides: Slide[], index: number) {
  const nearby = [index, index + 1, index + 2, index - 1].flatMap((i) => slides[i] ? slideAssets(slides[i]) : []);
  // Тот же брейкпоинт, что у Baked: к финалу декодирован видимый вариант планеты.
  const finalAssets = window.matchMedia("(min-aspect-ratio: 155/100)").matches ? FINAL_DESKTOP : FINAL_TABLET;
  setWindow([...nearby, ...PLAYER_ASSETS, ...finalAssets]);
}

export function warmWelcome(firstSlides: Slide[]) {
  setWindow(firstSlides.flatMap(slideImages));
}

export function clearDecoded() {
  setWindow([]);
}

export function isDecoded(slide: Slide) {
  const format = currentAssetFormat();
  return !!format && slideImages(slide).every((name) => images.get(assetUrl(name, format))?.ready);
}

export function whenDecoded(slide: Slide, timeoutMs: number): Promise<void> {
  if (isDecoded(slide)) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, timeoutMs);
    const finish = () => {
      window.clearTimeout(timer);
      resolve();
    };
    void getAssetFormat().then((format) => Promise.all(slideImages(slide).map((name) =>
      decode(assetUrl(name, format), windowAssets.has(name)),
    ))).then((results) => {
      if (results.every(Boolean)) finish();
    }, finish);
  });
}
