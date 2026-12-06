import { parseCaloriesInput, parseProteinInput } from "@/utils/calorieWeek";

/** Atwater factors used on nutrition labels. Fiber is not part of this split. */
const KCAL_PER_GRAM = {
  protein: 4,
  carbs: 4,
  fat: 9,
} as const;

export type MacroSlot = keyof typeof KCAL_PER_GRAM;

export type MissingMacroFill = {
  slot: MacroSlot;
  value: string;
};

function readEnteredMacro(value: string): number | "empty" | "invalid" {
  if (!value.trim()) return "empty";
  const parsed = parseProteinInput(value);
  if (parsed === null) return "invalid";
  return parsed;
}

/**
 * When calories and exactly two of protein, carbs, and fat are entered,
 * the blank one is the whole grams that make 4/4/9 add up to those calories.
 * Returns nothing when the remainder is negative or cannot fit the field.
 */
export function suggestMissingMacro(input: {
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
}): MissingMacroFill | null {
  const calories = parseCaloriesInput(input.calories);
  if (calories === null) return null;

  const protein = readEnteredMacro(input.protein);
  const carbs = readEnteredMacro(input.carbs);
  const fat = readEnteredMacro(input.fat);
  if (protein === "invalid" || carbs === "invalid" || fat === "invalid") {
    return null;
  }

  const missing = (
    [
      ["protein", protein],
      ["carbs", carbs],
      ["fat", fat],
    ] as const
  ).filter((entry) => entry[1] === "empty");
  if (missing.length !== 1) return null;

  const slot = missing[0][0];
  const proteinGrams = protein === "empty" ? 0 : protein;
  const carbGrams = carbs === "empty" ? 0 : carbs;
  const fatGrams = fat === "empty" ? 0 : fat;
  const used =
    proteinGrams * KCAL_PER_GRAM.protein +
    carbGrams * KCAL_PER_GRAM.carbs +
    fatGrams * KCAL_PER_GRAM.fat;
  const grams = (calories - used) / KCAL_PER_GRAM[slot];
  if (!Number.isFinite(grams) || grams < 0) return null;

  const rounded = Math.round(grams);
  if (rounded > 9999) return null;

  return { slot, value: String(rounded) };
}
