type MacroArgs = {
  fatG?: number | null;
  carbsG?: number | null;
  fiberG?: number | null;
};

const MACRO_KEYS = ["fatG", "carbsG", "fiberG"] as const;

function roundMacro(value: number) {
  return Math.round(value * 10) / 10;
}

export function storedMacros(args: MacroArgs) {
  const stored: { fatG?: number; carbsG?: number; fiberG?: number } = {};
  for (const key of MACRO_KEYS) {
    const value = args[key];
    if (typeof value !== "number") continue;
    stored[key] = roundMacro(value);
  }
  return stored;
}

export function applyMacroPatch<
  T extends { fatG?: number; carbsG?: number; fiberG?: number },
>(entry: T, args: MacroArgs) {
  const next = { ...entry };
  for (const key of MACRO_KEYS) {
    if (args[key] === undefined) continue;
    const value = args[key];
    if (value === null || value === undefined) {
      delete next[key];
    } else {
      next[key] = roundMacro(value);
    }
  }
  return next;
}
