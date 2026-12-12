export function selectScenario<T extends { categories: string[] }>(
  scenarios: T[],
  categories: string[],
  random: () => number = Math.random,
): T | null {
  const wanted = new Set(categories);
  const matches = scenarios.filter((scenario) =>
    scenario.categories.some((category) => wanted.has(category)),
  );
  if (matches.length === 0) return null;
  const index = Math.min(
    matches.length - 1,
    Math.max(0, Math.floor(random() * matches.length)),
  );
  return matches[index] ?? null;
}
