// One line of the demo's trace, as an SVG path from (0, 110) to (1080, 110). `side` is 1 or -1, `dip` flattens the
// middle and `phase` moves the wave along.
export function wave(side: number, amplitude: number, dip = 0, phase = 0): string {
  const points = Array.from({ length: 121 }, (_, i) => {
    const t = i / 120;
    const ends = Math.sin(Math.PI * t) ** 0.8;
    const middle = 1 - dip * Math.exp(-(((t - 0.5) / 0.13) ** 2));
    const y = 110 - side * 92 * amplitude * ends * middle * Math.sin(6 * Math.PI * t - phase);
    return `${(1080 * t).toFixed(1)} ${y.toFixed(1)}`;
  });
  return `M${points.join(' L')}`;
}
