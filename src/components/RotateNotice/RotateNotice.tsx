import s from "./RotateNotice.module.css";

/**
 * Заглушка для вертикальной ориентации: демо-стенд рассчитан только на горизонтальные экраны
 * (ноутбуки, мониторы, планшеты в альбомной ориентации). Показывается чистым CSS
 * (`@media (orientation: portrait)`), без JS — работает и до гидрации, и мгновенно при повороте.
 * Приложение под ней продолжает жить: после поворота показ продолжается с того же места.
 */
export function RotateNotice() {
  return (
    <div className={s.root} role="alert" aria-live="polite">
      <div className={s.icon} aria-hidden>
        <svg className={s.device} viewBox="0 0 64 96" fill="none">
          <rect x="3" y="3" width="58" height="90" rx="10" stroke="currentColor" strokeWidth="5" />
          <rect x="24" y="10" width="16" height="4" rx="2" fill="currentColor" />
        </svg>
        <svg className={s.arrow} viewBox="0 0 48 48" fill="none">
          {/* отражена по горизонтали: телефон поворачивается против часовой (rotate -90°) */}
          <g transform="matrix(-1 0 0 1 48 0)">
            <path d="M8 22a16 16 0 0 1 28-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <path d="M37 3v10H27" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      </div>
      <p className={s.title}>Поверните устройство</p>
      <p className={s.text}>Демо-стенд работает только в&nbsp;горизонтальной ориентации</p>
    </div>
  );
}
