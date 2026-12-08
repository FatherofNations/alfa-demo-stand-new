/**
 * Префикс адреса сайта: пусто локально, «/alfa-demo-stand-new» на GitHub Pages
 * (задаётся при сборке переменной NEXT_PUBLIC_BASE_PATH, её же читает next.config).
 * Все пути к файлам из public/ — через `asset()`.
 */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "");

export const asset = (path: string) => BASE_PATH + path;
