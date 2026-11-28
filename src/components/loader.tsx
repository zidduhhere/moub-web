// moub's loader: a circle, square and triangle that swing out while turning, then fold back in.
export function Loader({ size = 44, quiet = false }: { size?: number; quiet?: boolean }) {
  const colors = quiet
    ? ["var(--color-lavender)", "var(--color-warm-yellow)", "var(--color-blue)"]
    : ["var(--color-burnt-orange)", "var(--color-blue)", "var(--color-warm-yellow)"];
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" role="status" aria-label="Loading">
      <g className="loader-turn">
        {colors.map((color, i) => (
          <g key={color} transform={`rotate(${i * 120})`}>
            <g className="loader-orbit">
              {i === 0 && <circle r="16" fill={color} />}
              {i === 1 && <rect x="-15" y="-15" width="30" height="30" rx="4" fill={color} />}
              {i === 2 && <path d="M0 -17 L17 15 L-17 15 Z" fill={color} />}
            </g>
          </g>
        ))}
      </g>
    </svg>
  );
}
