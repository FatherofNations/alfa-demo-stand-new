type ArrowRightIconProps = {
  /** размер в пикселях макета */
  size?: number;
  color?: string;
  className?: string;
};

/** glyph-26 arrow-right-line 24 (core-ds), в макете плеера отрисован в 32px */
export function ArrowRightIcon({ size = 24, color = "currentColor", className }: ArrowRightIconProps) {
  return (
    <svg
      className={className}
      style={{ width: `${size}rem`, height: `${size}rem` }}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <path
        transform="translate(4.0415 5.793)"
        d="M14.917 5.20703H15V5.29004L15.917 6.20703L15 7.12402V7.20703H14.917L9.70996 12.4141L8.2959 11L12.0889 7.20703H0V5.20703H12.0889L8.2959 1.41406L9.70996 0L14.917 5.20703Z"
        fill={color}
      />
    </svg>
  );
}
