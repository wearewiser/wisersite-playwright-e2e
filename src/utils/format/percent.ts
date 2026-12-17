/**
 * Every percentage on the Analytics pages (WP23-615 decision, 23 Nov 2026, agreed as a universal
 * rule): one decimal place, whole numbers keep it ("34.0%"), rounded half up, values under 0.1%
 * read "<0.1%" rather than "0.0%", and percentage-point changes also take one decimal.
 *
 * "Half up" is applied to the size of the value (half away from zero), so a −8.45 change reads
 * "8.5" like a +8.45 one. The 1e-9 nudge stops a float such as 8.45 (stored as 8.4499…) from
 * rounding down.
 */
export function roundPercent(value: number): number {
  return Math.sign(value) * (Math.round(Math.abs(value) * 10 + 1e-9) / 10) + 0;
}

/** `34` → "34.0%", `0.04` → "<0.1%", `0` → "0.0%" (WP23-615). The value is already ×100. */
export function formatPercent(value: number, unit: '%' | 'pp' = '%'): string {
  const rounded = Math.abs(roundPercent(value));
  if (rounded === 0) return value !== 0 ? `<0.1${unit}` : `0.0${unit}`;
  return `${rounded.toFixed(1)}${unit}`;
}
