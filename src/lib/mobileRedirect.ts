/**
 * Телефоны уходят на мобильную сборку демо-стенда — до загрузки React и выбора сегмента.
 * Скрипт встраивается в <head> строкой (см. app/layout.tsx) и выполняется синхронно при
 * разборе HTML, поэтому десктопная страница на телефоне даже не мелькает.
 *
 * Телефон, если:
 *  1. в юзер-агенте iPhone / iPod / «Android … Mobile» / Windows Phone / Mobi и т. п.
 *     Исключения — планшеты: iPad (в узком окне Split View шлёт «Mobile»), «Tablet» и Android
 *     без «Mobile» (так Chrome и Firefox помечают Android-планшеты) — до проверки userAgentData;
 *  2. Chromium сам говорит, что устройство мобильное (navigator.userAgentData.mobile);
 *  3. сенсорное устройство, которое притворяется Маком (iPadOS, iPhone в режиме «Версия для ПК»,
 *     вероятно — раскладной iPhone Duo): короткая сторона экрана меньше 744 css-px (iPad mini —
 *     ровно 744, все iPad остаются здесь);
 *  4. раскладушки (iPhone Duo, Galaxy Fold, Pixel Fold) — даже если шлют юзер-агент iPad, Мака или
 *     Android-планшета: сенсорный экран почти квадратный, стороны относятся меньше чем 1.3.
 *     У всех iPad это отношение ≥ 1.33 (4:3 и длиннее), у Android-планшетов ~1.6;
 *  5. любое другое сенсорное устройство с короткой стороной меньше 600 css-px.
 * Решаем один раз при открытии: поворот или раскрытие устройства посреди показа ничего не меняет.
 *
 * `?desktop=1` — остаться на десктопной версии (запоминается в localStorage), `?desktop=0` — сбросить.
 * Адрес мобильной версии — NEXT_PUBLIC_MOBILE_URL при сборке; пусто — редиректа нет.
 */

export const MOBILE_URL = process.env.NEXT_PUBLIC_MOBILE_URL ?? "https://glamborghini.github.io/demo-stand2027/";

/** Короткая сторона экрана, начиная с которой сенсорное устройство — уже планшет (css-px) */
const PHONE_MAX_SIDE = 600;
/** То же для «притворщиков-Маков»: меньше самого маленького iPad (mini — 744) */
const APPLE_PHONE_MAX_SIDE = 744;
/** Экран короче этого отношения сторон — раскрытая раскладушка, а не планшет (iPad ≥ 1.33) */
const FOLD_MAX_RATIO = 1.3;

export function mobileRedirectScript(url: string) {
  if (!url) return "";
  return `(function(){try{
// У отдельных 3D-сцен нет аналога на мобильном стенде.
if(["/ice-3d","/ice-awards","/games","/offices"].some(function(p){return location.pathname.endsWith(p+"/")||location.pathname.endsWith(p)}))return;
var KEY="demo-stand:desktop",q=location.search,n=navigator,ua=n.userAgent||"";
if(/[?&]desktop=1(&|$)/.test(q)){try{localStorage.setItem(KEY,"1")}catch(e){}return}
if(/[?&]desktop=0(&|$)/.test(q)){try{localStorage.removeItem(KEY)}catch(e){}}
else{try{if(localStorage.getItem(KEY)==="1")return}catch(e){}}
var sc=screen,sw=sc.width,sh=sc.height,side=Math.min(sw,sh),ratio=Math.max(sw,sh)/(side||1);
var touch=n.maxTouchPoints>1||matchMedia("(pointer: coarse)").matches;
var fold=touch&&ratio<${FOLD_MAX_RATIO};
var tablet=/iPad|Tablet/i.test(ua)||(/Android/i.test(ua)&&!/Mobile/i.test(ua));
var phone=tablet?fold:(/iPhone|iPod|Windows Phone|IEMobile|BlackBerry|BB10|Opera Mini|webOS/i.test(ua)||/Android.*Mobile|Mobi/i.test(ua)||(n.userAgentData&&n.userAgentData.mobile===true)
||(touch&&/Macintosh/.test(ua)&&(side<${APPLE_PHONE_MAX_SIDE}||fold))||(touch&&side<${PHONE_MAX_SIDE}));
if(phone){document.documentElement.style.visibility="hidden";location.replace(${JSON.stringify(url)})}
}catch(e){}})();`;
}
