// Radar4Life mark: concentric rings with a gold spark. The outer ring follows --logoInk so it reads on light and dark.
export function LogoMark({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <circle cx="32" cy="32" r="24.73" stroke="var(--logoInk,#0B1626)" strokeWidth="3.27" strokeDasharray="112.73 42.18" strokeLinecap="round" />
      <circle cx="32" cy="32" r="16" stroke="#006C4D" strokeWidth="3.64" strokeDasharray="76.36 24.73" strokeLinecap="round" />
      <circle cx="32" cy="32" r="7.27" stroke="#12B886" strokeWidth="3.27" />
      <path d="M46.55 8.73L48.58 13.96L53.82 16L48.58 18.04L46.55 23.27L44.51 18.04L39.27 16L44.51 13.96L46.55 8.73Z" fill="#D4AF5A" />
    </svg>
  );
}
