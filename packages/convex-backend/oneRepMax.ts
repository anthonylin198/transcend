export type LiftMax = {
  name: string;
  pounds: number;
};

export type LoadScope = {
  maxes: readonly LiftMax[];
  sectionTitle: string;
  notes: string;
};

export type ResolvedLoad = {
  name: string;
  pounds: number;
  label: string;
  basis: string;
};

type ParsedPercent = {
  low: number;
  high: number | null;
  open: boolean;
};

type LiftMatch = {
  max: LiftMax;
  direct: boolean;
};

const PHRASES: { id: string; phrase: string }[] = [
  { id: "clean and jerk", phrase: "clean and jerk" },
  { id: "clean and jerk", phrase: "c and j" },
  { id: "overhead squat", phrase: "overhead squat" },
  { id: "front squat", phrase: "front squat" },
  { id: "back squat", phrase: "back squat" },
  { id: "push press", phrase: "push press" },
  { id: "push jerk", phrase: "push jerk" },
  { id: "split jerk", phrase: "split jerk" },
  { id: "power snatch", phrase: "power snatch" },
  { id: "power clean", phrase: "power clean" },
  { id: "hang clean", phrase: "hang clean" },
  { id: "squat clean", phrase: "squat clean" },
  { id: "bench press", phrase: "bench press" },
  { id: "bench press", phrase: "bench" },
  { id: "deadlift", phrase: "deadlift" },
  { id: "snatch", phrase: "snatch" },
  { id: "clean", phrase: "clean" },
  { id: "jerk", phrase: "jerk" },
];

/** When the workout names a variation the user has not saved, use the parent max. */
const FALLBACK: Record<string, readonly string[]> = {
  "power snatch": ["snatch"],
  snatch: ["power snatch"],
  "power clean": ["clean"],
  "hang clean": ["clean", "power clean"],
  "squat clean": ["clean", "power clean"],
  clean: ["power clean"],
  "push jerk": ["jerk"],
  "split jerk": ["jerk"],
  jerk: ["push jerk"],
};

const PLURAL: Record<string, string> = {
  squats: "squat",
  presses: "press",
  deadlifts: "deadlift",
  cleans: "clean",
  jerks: "jerk",
  snatches: "snatch",
  benches: "bench",
};

const PERCENT_RE =
  /(\d+(?:\.\d+)?)(?:\s*[–—-]\s*\d+(?:\.\d+)?)?\s*%\+?/g;

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(
      /\b(squats|presses|deadlifts|cleans|jerks|snatches|benches)\b/g,
      (word) => PLURAL[word] ?? word,
    )
    .replace(/\s+/g, " ")
    .trim();
}

function canonicalIds(value: string) {
  const padded = ` ${normalize(value)} `;
  const hits: { start: number; end: number; id: string }[] = [];
  for (const { id, phrase } of PHRASES) {
    const needle = ` ${phrase} `;
    let from = 0;
    while (from < padded.length) {
      const at = padded.indexOf(needle, from);
      if (at < 0) break;
      hits.push({ start: at, end: at + needle.length, id });
      from = at + 1;
    }
  }

  hits.sort(
    (a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start,
  );
  const used: { start: number; end: number }[] = [];
  const found: { start: number; id: string }[] = [];
  for (const hit of hits) {
    if (used.some((span) => hit.start < span.end && span.start < hit.end)) {
      continue;
    }
    used.push(hit);
    found.push({ start: hit.start, id: hit.id });
  }

  found.sort((a, b) => a.start - b.start);
  const ids: string[] = [];
  for (const hit of found) {
    if (!ids.includes(hit.id)) ids.push(hit.id);
  }
  return ids;
}

function soleCanonicalId(name: string) {
  const normalized = normalize(name);
  // A saved max named only "Squat" is a back squat. Bare "squat" in a workout
  // stays unmatched so air squats do not pick up a barbell max.
  if (normalized === "squat") return "back squat";
  const ids = canonicalIds(name);
  return ids.length === 1 ? ids[0] : null;
}

function pickOne(matches: LiftMax[], id: string) {
  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];
  const primary = matches.find((max) => normalize(max.name) === id);
  if (primary) return primary;
  return [...matches].sort((a, b) => b.name.length - a.name.length)[0];
}

function resolveId(id: string, maxes: readonly LiftMax[]): LiftMatch | null {
  const direct = maxes.filter((max) => soleCanonicalId(max.name) === id);
  const chosen = pickOne(direct, id);
  if (chosen) return { max: chosen, direct: true };

  const fallbackIds = FALLBACK[id] ?? [];
  const fallback = maxes.filter((max) => {
    const sole = soleCanonicalId(max.name);
    return sole != null && fallbackIds.includes(sole);
  });
  const fallbackChosen = pickOne(fallback, id);
  if (!fallbackChosen) return null;
  return { max: fallbackChosen, direct: false };
}

function customKey(name: string) {
  if (soleCanonicalId(name)) return null;
  const key = normalize(name);
  if (key.split(" ").length < 2 || key.length < 8) return null;
  return key;
}

function matchLift(
  contexts: readonly string[],
  maxes: readonly LiftMax[],
): LiftMatch | null {
  if (maxes.length === 0) return null;

  for (const context of contexts) {
    const ids = canonicalIds(context);
    if (ids.length !== 1) continue;
    return resolveId(ids[0], maxes);
  }

  for (const context of contexts) {
    if (canonicalIds(context).length > 0) continue;
    const padded = ` ${normalize(context)} `;
    const custom = maxes.filter((max) => {
      const key = customKey(max.name);
      return key != null && padded.includes(` ${key} `);
    });
    if (custom.length === 1) return { max: custom[0], direct: true };
  }

  return null;
}

function validPercent(value: number) {
  return Number.isFinite(value) && value > 0 && value <= 150;
}

function parsePercent(value: string | number): ParsedPercent | null {
  if (typeof value === "number") {
    if (!validPercent(value)) return null;
    return { low: value, high: null, open: false };
  }

  const match = value.match(
    /(\d+(?:\.\d+)?)(?:\s*[–—-]\s*(\d+(?:\.\d+)?))?\s*%(\s*\+)?/,
  );
  if (!match) return null;
  const low = Number(match[1]);
  const high = match[2] != null ? Number(match[2]) : null;
  if (!validPercent(low)) return null;
  if (high != null && (!validPercent(high) || high <= low)) return null;
  return { low, high, open: Boolean(match[3]?.includes("+")) };
}

export function formatPounds(value: number) {
  const rounded = Math.round(value * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${text} lb`;
}

function formatLoadNumber(value: number) {
  const rounded = Math.round(value * 100) / 100;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(2).replace(/0$/, "");
}

/** Exact percentage. 70% of 245 is 171.5. */
function plateWeight(oneRm: number, percent: number) {
  const rounded = Math.round(((oneRm * percent) / 100) * 100) / 100;
  return rounded > 0 ? rounded : null;
}

function loadLabel(oneRm: number, parsed: ParsedPercent) {
  const low = plateWeight(oneRm, parsed.low);
  if (low == null) return null;
  if (parsed.high != null) {
    const high = plateWeight(oneRm, parsed.high);
    if (high == null || high === low) return `${formatLoadNumber(low)} lb`;
    return `${formatLoadNumber(low)}–${formatLoadNumber(high)} lb`;
  }
  return parsed.open
    ? `${formatLoadNumber(low)} lb+`
    : `${formatLoadNumber(low)} lb`;
}

function basisFor(match: LiftMatch) {
  const pounds = formatPounds(match.max.pounds);
  if (match.direct) return `based on 1RM of ${pounds}`;
  return `based on ${match.max.name} 1RM of ${pounds}`;
}

export function isPercentColumn(key: string) {
  return key.toLowerCase().includes("percent");
}

export function percentContexts(
  value: string | number | undefined,
  rowLift: string,
  scope: LoadScope,
) {
  return [
    typeof value === "string" ? value : "",
    rowLift,
    scope.sectionTitle,
    scope.notes,
  ].filter((entry) => entry.trim() !== "");
}

export function resolvePercentLoad(
  value: string | number | undefined,
  contexts: readonly string[],
  maxes: readonly LiftMax[],
): ResolvedLoad | null {
  if (value == null || maxes.length === 0) return null;
  const parsed = parsePercent(value);
  if (!parsed) return null;
  const matched = matchLift(contexts, maxes);
  if (!matched) return null;
  const label = loadLabel(matched.max.pounds, parsed);
  if (!label) return null;
  return {
    name: matched.max.name,
    pounds: matched.max.pounds,
    label,
    basis: basisFor(matched),
  };
}

export function appendLoad(
  plain: string,
  load: ResolvedLoad | null,
  withBasis: boolean,
) {
  if (!load || plain === "—") return plain;
  const detail = withBasis ? `${load.label} · ${load.basis}` : load.label;
  return `${plain} · ${detail}`;
}

export function soleBasis(loads: readonly ResolvedLoad[]) {
  if (loads.length === 0) return null;
  const key = (load: ResolvedLoad) =>
    `${normalize(load.name)}:${load.pounds}:${load.basis}`;
  const first = key(loads[0]);
  return loads.every((load) => key(load) === first) ? loads[0].basis : null;
}

export function basisSentence(basis: string) {
  return basis.charAt(0).toUpperCase() + basis.slice(1);
}

export function annotateLoadText(
  text: string,
  contexts: readonly string[],
  maxes: readonly LiftMax[],
) {
  if (maxes.length === 0 || text.includes("based on 1RM")) return text;
  const matched = matchLift([text, ...contexts], maxes);
  if (!matched) return text;
  const basis = basisFor(matched);
  return text.replace(PERCENT_RE, (token) => {
    const parsed = parsePercent(token);
    if (!parsed) return token;
    const label = loadLabel(matched.max.pounds, parsed);
    if (!label) return token;
    return `${token} (${label}, ${basis})`;
  });
}
