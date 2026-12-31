const AU_KM = 149_597_870.7;
const LIGHT_SPEED_KM_S = 299_792.458;
const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function formatDistance(km: number): string {
  return km >= 0.1 * AU_KM ? `${(km / AU_KM).toFixed(4)} AU` : `${integer.format(km)} km`;
}

export function formatLightTime(km: number): string {
  const seconds = km / LIGHT_SPEED_KM_S;
  if (seconds < 60) return `${seconds.toFixed(2)} s`;
  const whole = Math.round(seconds);
  if (whole < 3600) return `${Math.floor(whole / 60)} min ${whole % 60} s`;
  const minutes = Math.round(seconds / 60);
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export function formatUtc(utcMs: number): string {
  return `${new Date(utcMs).toISOString().slice(0, 19).replace('T', ' ')} UTC`;
}

export function formatPeriod(days: number): string {
  const size = Math.abs(days);
  if (size < 3) return `${(size * 24).toFixed(2)} hours`;
  if (size < 1000) return `${size.toFixed(1)} days`;
  return `${(size / 365.25).toFixed(1)} years`;
}

export function formatMass(kg: number): string {
  const exponent = Math.floor(Math.log10(kg));
  const superscript = String(exponent).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)] ?? d);
  return `${(kg / 10 ** exponent).toFixed(3)} × 10${superscript} kg`;
}

/** Ratio with three significant digits, for example "11.0" or "0.0123". */
export function formatRatio(ratio: number): string {
  return ratio >= 1000 ? integer.format(ratio) : ratio.toPrecision(3);
}

export function formatCountdown(targetMs: number, nowMs: number): string {
  const minutes = Math.round((targetMs - nowMs) / 60_000);
  if (minutes === 0) return 'now';
  const size = Math.abs(minutes);
  const [value, unit] =
    size < 60 ? [size, 'minute'] : size < 2880 ? [Math.round(size / 60), 'hour'] : [Math.round(size / 1440), 'day'];
  const text = `${integer.format(value)} ${unit}${value === 1 ? '' : 's'}`;
  return minutes > 0 ? `in ${text}` : `${text} ago`;
}
