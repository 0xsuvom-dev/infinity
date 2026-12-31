const LIGHT_SPEED_KM_S = 299_792.458;
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function formatDistance(km: number): string {
  if (km >= 1e9) return `${(km / 1e9).toFixed(3)} billion km`;
  if (km >= 1e7) return `${(km / 1e6).toFixed(1)} million km`;
  return `${integer.format(km)} km`;
}

/** Temperatures are stored as "95 to 390 K at equator". This gives "−178 to 117 °C". */
export function toCelsius(kelvinText: string): string {
  const [, low, high = ''] = /(?:([\d,]+) to )?([\d,]+) K/.exec(kelvinText) ?? [];
  const convert = (text: string) =>
    integer.format(Math.round(Number(text.replace(',', '')) - 273.15)).replace('-', '−');
  return `${low ? `${convert(low)} to ` : ''}${convert(high)} °C`;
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
  const date = new Date(utcMs);
  const time = date.toISOString().slice(11, 19);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}, ${time} UTC`;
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

export function formatDay(utcMs: number): string {
  return formatUtc(utcMs).split(',')[0] ?? '';
}
