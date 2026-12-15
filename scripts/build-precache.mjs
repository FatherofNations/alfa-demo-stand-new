import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const out = path.resolve(import.meta.dirname, "../out");
const excluded = new Set(["/sw.js", "/precache-manifest.json", "/alfa-business-preview.jpg"]);
const slideOrder = [
  "login",
  "onboarding",
  "accountant",
  "home",
  "assistant",
  "dashboard",
  "benefits",
  "feedback",
  "onboarding-ksb",
  "ksb-boss",
  "ksb-expert",
];
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

async function* walk(dir, segments = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    const parts = [...segments, entry.name];
    if (entry.isDirectory()) yield* walk(file, parts);
    else if (entry.isFile()) yield { file, url: "/" + parts.map(encodeURIComponent).join("/") };
  }
}

function group(url) {
  if (url.startsWith("/audio/first-login.") || url.startsWith("/video/onboarding.")) return "intro";
  if (url.startsWith("/video/")) return "video";
  if (/^\/(assets|svg)\/(onboarding-ksb|ksb[-/])/.test(url)) return "large";
  if (/^\/assets\/(welcome|player|final)\//.test(url)) return "shell";
  if (url.startsWith("/assets/") || url.startsWith("/svg/")) return "small";
  return "shell";
}

function smallOrder(a, b) {
  const folderA = a.split("/")[2];
  const folderB = b.split("/")[2];
  const rank = (folder) => {
    const index = slideOrder.indexOf(folder);
    return index === -1 ? slideOrder.length : index;
  };
  return rank(folderA) - rank(folderB) || compare(folderA, folderB) || compare(a, b);
}

const files = [];
// Загружаем тяжёлые модули только на страницах 3D-проб.
const gameRoutes = ["ice-3d", "ice-awards", "games", "offices"];
const gameChunks = new Set();
async function loadModules(pathname) {
  try {
    return JSON.parse(await readFile(pathname, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return {};
  }
}
// Webpack uses a shared manifest. Turbopack uses a manifest per route.
const shared = await loadModules(path.resolve(out, "../.next/react-loadable-manifest.json"));
for (const route of gameRoutes) {
  const manifest = path.resolve(out, "../.next/server/app", route, "page/react-loadable-manifest.json");
  const modules = Object.values(await loadModules(manifest));
  for (const [source, entry] of Object.entries(shared)) {
    if (source.startsWith(`app/${route}/`)) modules.push(entry);
  }
  for (const { files } of modules) {
    for (const file of files) gameChunks.add("/_next/" + file);
  }
}
for await (const entry of walk(out)) {
  if (!excluded.has(entry.url) && !/\.(html|txt|map)$/i.test(entry.url)) files.push(entry);
}
files.sort((a, b) => compare(a.url, b.url));

const hash = createHash("sha1");
const groups = { shell: [], intro: [], small: [], large: [], video: [] };
const avif = [];
const webp = [];
const bytes = {};
for (const { file, url } of files) {
  const data = await readFile(file);
  hash.update(`${url}\0${data.length}\0`).update(data);
  if (
    gameChunks.has(url) ||
    gameRoutes.some((route) => url.startsWith(`/${route}/`) || url.startsWith(`/_next/static/chunks/app/${route}/`))
  ) continue;
  groups[group(url)].push(url);
  if (url.endsWith(".avif")) avif.push(url);
  if (url.endsWith(".webp")) webp.push(url);
  bytes[url] = data.length;
}
groups.small.sort(smallOrder);
const version = hash.digest("hex").slice(0, 12);

const workerPath = path.join(out, "sw.js");
const worker = await readFile(path.resolve(import.meta.dirname, "../public/sw.js"), "utf8");
await writeFile(workerPath, worker.replace("__PRECACHE_VERSION__", version));
await writeFile(path.join(out, "precache-manifest.json"), JSON.stringify({ version, groups, avif, webp, bytes }) + "\n");

console.log(`Precache ${version} (AVIF):`);
for (const [name, urls] of Object.entries(groups)) {
  const selected = urls.filter((url) => !url.endsWith(".webp"));
  const size = selected.reduce((sum, url) => sum + bytes[url], 0);
  console.log(`  ${name}: ${selected.length} files, ${(size / 1024).toFixed(1)} KiB (${size} bytes)`);
}
