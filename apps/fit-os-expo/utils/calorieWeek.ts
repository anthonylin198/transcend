export type DatedCalorieLog = {
  date: string;
  calories: number;
  proteinG: number;
  fatG?: number;
  carbsG?: number;
  fiberG?: number;
  createdAt: number;
};

type MacroKey = "fatG" | "carbsG" | "fiberG";

export function macroTotal(
  logs: readonly Partial<Record<MacroKey, number>>[],
  key: MacroKey,
) {
  let total = 0;
  let seen = false;
  for (const log of logs) {
    const value = log[key];
    if (value === undefined) continue;
    seen = true;
    total += value;
  }
  return seen ? total : undefined;
}

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Local calendar day as YYYY-MM-DD. Do not use Date#toISOString for this. */
export function toLocalDateKey(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(dateKey: string) {
  const match = DATE_KEY_PATTERN.exec(dateKey);
  if (!match) {
    throw new Error("Date must use YYYY-MM-DD");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (toLocalDateKey(date) !== dateKey) {
    throw new Error("Date must use YYYY-MM-DD");
  }
  return date;
}

export function startOfLocalDay(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

export function addDays(day: Date, amount: number) {
  const next = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  next.setDate(next.getDate() + amount);
  return next;
}

export function startOfWeekSunday(day: Date) {
  const start = startOfLocalDay(day);
  start.setDate(start.getDate() - start.getDay());
  return start;
}

export function getSundayWeek(day: Date) {
  const start = startOfWeekSunday(day);
  const end = addDays(start, 6);
  return {
    start,
    end,
    startKey: toLocalDateKey(start),
    endKey: toLocalDateKey(end),
  };
}

/** Previous Saturday through today. No days after today. */
export function getFitnessLogDays(today: Date) {
  const first = addDays(getSundayWeek(today).start, -1);
  const lastKey = toLocalDateKey(today);
  const days: Date[] = [];
  for (let day = first; toLocalDateKey(day) <= lastKey; day = addDays(day, 1)) {
    days.push(day);
  }
  return days;
}

export function eachDateKeyOfWeek(startKey: string) {
  const start = parseLocalDateKey(startKey);
  return Array.from({ length: 7 }, (_, index) =>
    toLocalDateKey(addDays(start, index)),
  );
}

type DayNutrition = {
  calories: number;
  proteinG: number;
  fatG?: number;
  carbsG?: number;
  fiberG?: number;
};

function addMacro(day: DayNutrition, key: MacroKey, value: number | undefined) {
  if (value === undefined) return;
  day[key] = (day[key] ?? 0) + value;
}

/** Average of days that have logs. Days with no entries are left out. */
export function averageLoggedDays<
  T extends {
    date: string;
    calories: number;
    proteinG: number;
    fatG?: number;
    carbsG?: number;
    fiberG?: number;
  },
>(
  logs: T[],
  startDate: string,
  endDateInclusive: string,
  excludeDate?: string,
) {
  const totalsByDate = new Map<string, DayNutrition>();

  for (const log of logs) {
    if (log.date < startDate || log.date > endDateInclusive) continue;
    if (excludeDate !== undefined && log.date === excludeDate) continue;

    const current = totalsByDate.get(log.date) ?? { calories: 0, proteinG: 0 };
    current.calories += log.calories;
    current.proteinG += log.proteinG;
    addMacro(current, "fatG", log.fatG);
    addMacro(current, "carbsG", log.carbsG);
    addMacro(current, "fiberG", log.fiberG);
    totalsByDate.set(log.date, current);
  }

  const dayCount = totalsByDate.size;
  if (dayCount === 0) {
    return {
      calories: 0,
      proteinG: 0,
      fatG: undefined,
      carbsG: undefined,
      fiberG: undefined,
      dayCount: 0,
      pending: true as const,
    };
  }

  let calories = 0;
  let proteinG = 0;
  const macroSums: Record<MacroKey, number> = { fatG: 0, carbsG: 0, fiberG: 0 };
  const macroDays: Record<MacroKey, number> = { fatG: 0, carbsG: 0, fiberG: 0 };
  for (const day of totalsByDate.values()) {
    calories += day.calories;
    proteinG += day.proteinG;
    for (const key of ["fatG", "carbsG", "fiberG"] as const) {
      const value = day[key];
      if (value === undefined) continue;
      macroSums[key] += value;
      macroDays[key] += 1;
    }
  }

  return {
    calories: calories / dayCount,
    proteinG: proteinG / dayCount,
    fatG: macroDays.fatG > 0 ? macroSums.fatG / macroDays.fatG : undefined,
    carbsG:
      macroDays.carbsG > 0 ? macroSums.carbsG / macroDays.carbsG : undefined,
    fiberG:
      macroDays.fiberG > 0 ? macroSums.fiberG / macroDays.fiberG : undefined,
    dayCount,
    pending: false as const,
  };
}

export function groupLogsByDate<T extends { date: string; createdAt: number }>(
  logs: T[],
) {
  const byDate = new Map<string, T[]>();
  for (const log of logs) {
    const entries = byDate.get(log.date);
    if (entries) {
      entries.push(log);
    } else {
      byDate.set(log.date, [log]);
    }
  }

  return [...byDate.entries()]
    .sort(([dateA], [dateB]) => (dateA < dateB ? 1 : dateA > dateB ? -1 : 0))
    .map(([date, entries]) => ({
      date,
      entries: [...entries].sort(
        (left, right) => right.createdAt - left.createdAt,
      ),
    }));
}

export function groupLogsByWeek<T extends DatedCalorieLog>(logs: T[]) {
  const byWeek = new Map<string, T[]>();
  for (const log of logs) {
    const weekStart = getSundayWeek(parseLocalDateKey(log.date)).startKey;
    const entries = byWeek.get(weekStart);
    if (entries) {
      entries.push(log);
    } else {
      byWeek.set(weekStart, [log]);
    }
  }

  return [...byWeek.entries()]
    .sort(([startA], [startB]) =>
      startA < startB ? 1 : startA > startB ? -1 : 0,
    )
    .map(([startKey, entries]) => {
      const endKey = toLocalDateKey(addDays(parseLocalDateKey(startKey), 6));
      return {
        startKey,
        endKey,
        entries,
        average: averageLoggedDays(entries, startKey, endKey),
      };
    });
}

export function formatLongDate(value: Date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(value);
}

export function formatShortDate(value: Date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(value);
}

export function formatWeekRange(start: Date, end: Date) {
  return `${formatShortDate(start)} – ${formatShortDate(end)}`;
}

export function formatLogDateHeading(dateKey: string, todayKey: string) {
  const shortDate = formatShortDate(parseLocalDateKey(dateKey));
  if (dateKey === todayKey) return `Today · ${shortDate}`;

  const yesterdayKey = toLocalDateKey(addDays(parseLocalDateKey(todayKey), -1));
  if (dateKey === yesterdayKey) return `Yesterday · ${shortDate}`;

  return shortDate;
}

export function formatCalories(value: number) {
  return Math.round(value).toLocaleString("en-US");
}

export function formatProtein(value: number) {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatOptionalMacro(value: number | undefined) {
  return value === undefined ? "" : formatProtein(value);
}

/** Blank is allowed. A non-empty value must be a macro amount. */
export function parseOptionalMacroInput(value: string) {
  if (!value.trim()) return { ok: true as const, value: null };
  const parsed = parseProteinInput(value);
  if (parsed === null) return { ok: false as const };
  return { ok: true as const, value: parsed };
}

export function formatTrackedMacros(macros: {
  fatG?: number;
  carbsG?: number;
  fiberG?: number;
}) {
  const parts: string[] = [];
  if (macros.fatG !== undefined) {
    parts.push(`${formatProtein(macros.fatG)}g fat`);
  }
  if (macros.carbsG !== undefined) {
    parts.push(`${formatProtein(macros.carbsG)}g carbs`);
  }
  if (macros.fiberG !== undefined) {
    parts.push(`${formatProtein(macros.fiberG)}g fiber`);
  }
  return parts.join(" · ");
}

export function parseCaloriesInput(value: string) {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 0) return null;
  return parsed;
}

export function parseProteinInput(value: string) {
  const trimmed = value.trim().replace(/\.$/, "");
  if (!/^\d+(\.\d)?$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}
