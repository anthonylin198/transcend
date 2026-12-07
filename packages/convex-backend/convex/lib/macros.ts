import { v } from "convex/values";

export const macroArg = v.optional(v.union(v.number(), v.null()));

export type MacroArgs = {
  fatG?: number | null;
  carbsG?: number | null;
  fiberG?: number | null;
};

const MACRO_FIELDS = [
  ["fatG", "Fat"],
  ["carbsG", "Carbohydrates"],
  ["fiberG", "Fiber"],
] as const;

export function normalizeMacroGrams(value: number, label: string) {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be 0 or more`);
  }
  return Math.round(value * 10) / 10;
}

/** Numbers to store on create. Null and omitted values are left off the document. */
export function macrosForCreate(args: MacroArgs) {
  const stored: { fatG?: number; carbsG?: number; fiberG?: number } = {};
  for (const [key, label] of MACRO_FIELDS) {
    const value = args[key];
    if (typeof value !== "number") continue;
    stored[key] = normalizeMacroGrams(value, label);
  }
  return stored;
}

/**
 * Patch for an update. Omitted args are left alone. Null removes the field.
 * Undefined in a Convex patch unsets that field.
 */
export function macrosForUpdate(args: MacroArgs) {
  const patch: { fatG?: number; carbsG?: number; fiberG?: number } = {};
  for (const [key, label] of MACRO_FIELDS) {
    if (args[key] === undefined) continue;
    const value = args[key];
    patch[key] =
      value === null || value === undefined
        ? undefined
        : normalizeMacroGrams(value, label);
  }
  return patch;
}
