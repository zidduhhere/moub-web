// moub's geometric mark in its welcome arrangement: a circle, a half-disc and three bands.
export function BrandMark({ size = 120 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="moub brand illustration">
      <rect x="14" y="65.5" width="52" height="7.5" rx="3.75" fill="var(--color-lavender)" />
      <rect x="24" y="78.5" width="40" height="7.5" rx="3.75" fill="var(--color-blue)" />
      <rect x="10" y="91.5" width="62" height="7.5" rx="3.75" fill="var(--color-muted-green)" />
      <path d="M1 61.5a23 23 0 0 1 46 0Z" fill="var(--color-ochre)" transform="rotate(-20 24 50)" />
      <circle cx="76" cy="20" r="17" fill="var(--color-burnt-orange)" />
    </svg>
  );
}
