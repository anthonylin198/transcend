const DAY_MS = 86_400_000;

function cycleStartUtc(cycleStart: string) {
  const [year, month, day] = cycleStart.split("-").map(Number);
  return Date.UTC(year, (month ?? 1) - 1, day ?? 1);
}

export function scheduledSlug(
  wodSlugs: readonly string[],
  date: Date,
  cycleStart: string,
) {
  if (wodSlugs.length === 0) return undefined;
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = Math.floor((day - cycleStartUtc(cycleStart)) / DAY_MS);
  const index =
    ((offset % wodSlugs.length) + wodSlugs.length) % wodSlugs.length;
  return wodSlugs[index];
}
