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
  return `${Math.floor(whole / 60)} min ${whole % 60} s`;
}

export function formatUtc(utcMs: number): string {
  return `${new Date(utcMs).toISOString().slice(0, 19).replace('T', ' ')} UTC`;
}
