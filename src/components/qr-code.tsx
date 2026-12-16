import { encode } from "uqr";

/**
 * A QR code as one SVG: dots for the modules, rounded corners for the three finders. Always dark on
 * white with a quiet border, in dark mode too, because cameras need it. Works on server and client.
 */
export function QrCode({ text, label, className = "" }: { text: string; label: string; className?: string }) {
  const { data, size } = encode(text, { ecc: "M", border: 0 });
  const finder = (x: number, y: number) => (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);
  let dots = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y][x] && !finder(x, y)) dots += `M${x + 0.04} ${y + 0.5}a.46.46 0 1 0 .92 0a.46.46 0 1 0-.92 0z`;
  return (
    <svg role="img" aria-label={label} viewBox={`-3 -3 ${size + 6} ${size + 6}`} className={className}>
      <rect x={-3} y={-3} width={size + 6} height={size + 6} rx={3} fill="#fff" />
      <path d={dots} fill="#1d1f20" />
      {[[0, 0], [size - 7, 0], [0, size - 7]].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x + 0.5} y={y + 0.5} width={6} height={6} rx={1.9} fill="none" stroke="#1d1f20" strokeWidth={1} />
          <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.9} fill="#b8336a" />
        </g>
      ))}
    </svg>
  );
}
