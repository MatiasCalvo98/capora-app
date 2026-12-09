const CAPAS: [number, number, number][] = [
  [15.3, 4.5, 17.4], [9.2, 9, 29.5], [6.1, 13.5, 9], [4.5, 18, 9], [4, 22.5, 9],
  [4.5, 27, 9], [6.1, 31.5, 9], [9.2, 36, 29.5], [15.3, 40.5, 17.4],
];

/** La C de nueve capas: todas en tinta, la última en el color de marca. */
export function Isotipo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      {CAPAS.map(([x, y, w], i) => (
        <rect key={i} x={x} y={y} width={w} height={3} rx={1.5} fill={i === CAPAS.length - 1 ? "var(--brand)" : "var(--ink)"} />
      ))}
    </svg>
  );
}
