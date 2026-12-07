"use client";

import { useState } from "react";
import Link from "next/link";
import { api, useMutation, useQuery } from "@transcend/convex";
import { AppTopNav } from "@/components/layout/AppTopNav";
import {
  addDays,
  dayDateLabel,
  dayTitle,
  startOfDay,
  toDateKey,
} from "@/lib/dates";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Couldn't save";
}

function LogDialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/70 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-zinc-400 hover:text-white"
          >
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function fieldClassName() {
  return "w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-zinc-100 outline-none ring-zinc-500 placeholder:text-zinc-600 focus:ring-2";
}

export default function HomePage() {
  const today = startOfDay(new Date());
  const [day, setDay] = useState(today);
  const [calorieOpen, setCalorieOpen] = useState(false);
  const [workoutOpen, setWorkoutOpen] = useState(false);
  const dayKey = toDateKey(day);
  const rangeEnd = toDateKey(addDays(day, 1));
  const home = useQuery(api.home.bootstrap.bootstrap, {
    rangeStartDateKey: dayKey,
    rangeEndDateKey: rangeEnd,
  });
  const deleteCalorieLog = useMutation(
    api.calorieLogs.deleteCalorieLog.deleteCalorieLog,
  );
  const deleteWorkoutLog = useMutation(
    api.workoutLogs.deleteWorkoutLog.deleteWorkoutLog,
  );

  const loading = home === undefined;
  const calorieLogs = (home?.calorieLogs ?? [])
    .filter((log) => log.date === dayKey)
    .sort((a, b) => a.createdAt - b.createdAt);
  const workoutLogs = (home?.workoutLogs ?? [])
    .filter((log) => log.date === dayKey)
    .sort((a, b) => a.createdAt - b.createdAt);
  const calories = calorieLogs.reduce((sum, log) => sum + log.calories, 0);
  const protein = calorieLogs.reduce((sum, log) => sum + log.proteinG, 0);
  const trackMacros = home?.profile?.macroTrackingEnabled ?? false;
  const title = dayTitle(day, today);

  return (
    <>
      <AppTopNav />
      <main className="mx-auto w-full max-w-xl px-5 pb-16 pt-8">
        <p className="text-xs tracking-[0.16em] text-zinc-500">
          {dayDateLabel(day).toUpperCase()}
        </p>
        <div className="mt-2 flex items-center justify-between gap-3">
          <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
          <div className="flex items-center">
            <button
              type="button"
              aria-label="Previous day"
              onClick={() => setDay((current) => addDays(current, -1))}
              className="px-2 py-1 text-xl text-zinc-300"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Next day"
              onClick={() => setDay((current) => addDays(current, 1))}
              className="px-2 py-1 text-xl text-zinc-300"
            >
              ›
            </button>
          </div>
        </div>

        <div className="mt-8 flex">
          <div className="w-1/2">
            <p className="text-4xl font-semibold tabular-nums">
              {loading ? "—" : calories.toLocaleString()}
            </p>
            <p className="text-sm text-zinc-400">Calories</p>
          </div>
          <div className="w-1/2">
            <p className="text-4xl font-semibold tabular-nums">
              {loading ? "—" : `${formatProtein(protein)}g`}
            </p>
            <p className="text-sm text-zinc-400">Protein</p>
          </div>
        </div>
        {trackMacros ? (
          <div className="mt-5 flex">
            <MacroStat label="Fat" value={sumMacro(calorieLogs, "fatG")} />
            <MacroStat label="Carbs" value={sumMacro(calorieLogs, "carbsG")} />
            <MacroStat label="Fiber" value={sumMacro(calorieLogs, "fiberG")} />
          </div>
        ) : null}
        {home?.profile ? <MacroToggle enabled={trackMacros} /> : null}

        <button
          type="button"
          onClick={() => setCalorieOpen(true)}
          className="mt-6 flex h-12 w-full items-center justify-center rounded-xl bg-white text-sm font-semibold text-black hover:bg-zinc-200"
        >
          Log calories
        </button>
        <div className="mt-2.5 flex gap-2.5">
          <button
            type="button"
            onClick={() => setWorkoutOpen(true)}
            className="flex h-12 flex-1 items-center justify-center rounded-xl border border-zinc-700 text-sm font-semibold hover:bg-zinc-900"
          >
            Log workout
          </button>
          <Link
            href={`/wod?date=${dayKey}`}
            className="flex h-12 items-center justify-center rounded-xl border border-zinc-700 px-4 text-sm font-semibold hover:bg-zinc-900"
          >
            View WOD
          </Link>
        </div>

        <h2 className="mt-10 text-base font-semibold">{title}&apos;s logs</h2>
        <p className="mt-4 text-xs text-zinc-500">Calories</p>
        {loading ? (
          <p className="mt-2 text-sm text-zinc-500">Loading</p>
        ) : calorieLogs.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500">Nothing logged yet</p>
        ) : (
          <ul className="mt-1 divide-y divide-zinc-800">
            {calorieLogs.map((log) => (
              <li
                key={log._id}
                className="flex items-start justify-between gap-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium">
                    {log.calories.toLocaleString()} cal ·{" "}
                    {formatProtein(log.proteinG)}g
                  </p>
                  {trackMacros && formatTrackedMacros(log) ? (
                    <p className="mt-1 text-sm text-zinc-400">
                      {formatTrackedMacros(log)}
                    </p>
                  ) : null}
                  {log.description ? (
                    <p className="mt-1 text-sm text-zinc-400">
                      {log.description}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm("Remove this calorie log?")) return;
                    void deleteCalorieLog({ calorieLogId: log._id });
                  }}
                  className="text-sm text-zinc-500 hover:text-white"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-6 text-xs text-zinc-500">Workouts</p>
        {loading ? (
          <p className="mt-2 text-sm text-zinc-500">Loading</p>
        ) : workoutLogs.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500">Nothing logged yet</p>
        ) : (
          <ul className="mt-1 divide-y divide-zinc-800">
            {workoutLogs.map((log) => (
              <li
                key={log._id}
                className="flex items-start justify-between gap-4 py-3"
              >
                <p className="text-sm">{log.description}</p>
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm("Remove this workout?")) return;
                    void deleteWorkoutLog({ workoutLogId: log._id });
                  }}
                  className="shrink-0 text-sm text-zinc-500 hover:text-white"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      {calorieOpen ? (
        <CalorieForm
          date={dayKey}
          trackMacros={trackMacros}
          onClose={() => setCalorieOpen(false)}
        />
      ) : null}
      {workoutOpen ? (
        <WorkoutForm date={dayKey} onClose={() => setWorkoutOpen(false)} />
      ) : null}
    </>
  );
}

function formatProtein(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function sumMacro(
  logs: ReadonlyArray<{ fatG?: number; carbsG?: number; fiberG?: number }>,
  key: "fatG" | "carbsG" | "fiberG",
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

function formatTrackedMacros(macros: {
  fatG?: number;
  carbsG?: number;
  fiberG?: number;
}) {
  const parts: string[] = [];
  if (macros.fatG !== undefined)
    parts.push(`${formatProtein(macros.fatG)}g fat`);
  if (macros.carbsG !== undefined) {
    parts.push(`${formatProtein(macros.carbsG)}g carbs`);
  }
  if (macros.fiberG !== undefined) {
    parts.push(`${formatProtein(macros.fiberG)}g fiber`);
  }
  return parts.join(" · ");
}

function MacroStat({
  label,
  value,
}: {
  label: string;
  value: number | undefined;
}) {
  return (
    <div className="w-1/3">
      <p className="text-xl font-semibold tabular-nums">
        {value === undefined ? "—" : `${formatProtein(value)}g`}
      </p>
      <p className="text-sm text-zinc-400">{label}</p>
    </div>
  );
}

function MacroToggle({ enabled }: { enabled: boolean }) {
  const setMacroTrackingEnabled = useMutation(
    api.profile.setMacroTrackingEnabled,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onChange(next: boolean) {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await setMacroTrackingEnabled({ enabled: next });
    } catch (toggleError) {
      setError(errorMessage(toggleError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-6">
      <label className="flex items-center justify-between gap-4">
        <span>
          <span className="block text-sm font-medium">
            Track fat, carbs, and fiber
          </span>
          <span className="block text-sm text-zinc-500">
            Optional on each entry. Leave any of them blank.
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label="Track fat, carbohydrates, and fiber"
          checked={enabled}
          disabled={saving}
          onChange={(event) => void onChange(event.target.checked)}
          className="h-5 w-5 accent-white"
        />
      </label>
      {error ? <p className="mt-2 text-sm text-red-300">{error}</p> : null}
    </div>
  );
}

function parseOptionalMacro(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  return parsed;
}

function CalorieForm({
  date,
  trackMacros,
  onClose,
}: {
  date: string;
  trackMacros: boolean;
  onClose: () => void;
}) {
  const createCalorieLog = useMutation(
    api.calorieLogs.createCalorieLog.createCalorieLog,
  );
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [fat, setFat] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fiber, setFiber] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    const calorieValue = Number(calories);
    const proteinValue = Number(protein);
    if (!Number.isInteger(calorieValue) || calorieValue < 0) {
      setError("Calories must be a whole number");
      return;
    }
    if (!Number.isFinite(proteinValue) || proteinValue < 0) {
      setError("Protein must be 0 or more");
      return;
    }
    const fatValue = trackMacros ? parseOptionalMacro(fat) : null;
    const carbsValue = trackMacros ? parseOptionalMacro(carbs) : null;
    const fiberValue = trackMacros ? parseOptionalMacro(fiber) : null;
    if (fatValue === undefined) {
      setError("Fat must be 0 or more");
      return;
    }
    if (carbsValue === undefined) {
      setError("Carbohydrates must be 0 or more");
      return;
    }
    if (fiberValue === undefined) {
      setError("Fiber must be 0 or more");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createCalorieLog({
        date,
        calories: calorieValue,
        proteinG: proteinValue,
        ...(trackMacros
          ? { fatG: fatValue, carbsG: carbsValue, fiberG: fiberValue }
          : {}),
        description: description.trim() || undefined,
      });
      onClose();
    } catch (submitError) {
      setError(errorMessage(submitError));
      setSaving(false);
    }
  }

  return (
    <LogDialog title="Log calories" onClose={onClose}>
      <form onSubmit={(event) => void onSubmit(event)} className="space-y-3">
        <input
          value={calories}
          onChange={(event) => setCalories(event.target.value)}
          inputMode="numeric"
          placeholder="Calories"
          className={fieldClassName()}
        />
        <input
          value={protein}
          onChange={(event) => setProtein(event.target.value)}
          inputMode="decimal"
          placeholder="Protein (g)"
          className={fieldClassName()}
        />
        {trackMacros ? (
          <>
            <input
              value={fat}
              onChange={(event) => setFat(event.target.value)}
              inputMode="decimal"
              placeholder="Fat (g), optional"
              aria-label="Fat in grams"
              className={fieldClassName()}
            />
            <input
              value={carbs}
              onChange={(event) => setCarbs(event.target.value)}
              inputMode="decimal"
              placeholder="Carbohydrates (g), optional"
              aria-label="Carbohydrates in grams"
              className={fieldClassName()}
            />
            <input
              value={fiber}
              onChange={(event) => setFiber(event.target.value)}
              inputMode="decimal"
              placeholder="Fiber (g), optional"
              aria-label="Fiber in grams"
              className={fieldClassName()}
            />
          </>
        ) : null}
        <input
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What was it"
          maxLength={200}
          className={fieldClassName()}
        />
        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        <button
          type="submit"
          disabled={saving}
          className="h-11 w-full rounded-xl bg-white text-sm font-semibold text-black disabled:opacity-60"
        >
          {saving ? "Saving" : "Save"}
        </button>
      </form>
    </LogDialog>
  );
}

function WorkoutForm({ date, onClose }: { date: string; onClose: () => void }) {
  const createWorkoutLog = useMutation(
    api.workoutLogs.createWorkoutLog.createWorkoutLog,
  );
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (!description.trim()) {
      setError("Describe your workout");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createWorkoutLog({ date, description: description.trim() });
      onClose();
    } catch (submitError) {
      setError(errorMessage(submitError));
      setSaving(false);
    }
  }

  return (
    <LogDialog title="Log workout" onClose={onClose}>
      <form onSubmit={(event) => void onSubmit(event)} className="space-y-3">
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What you did"
          rows={4}
          maxLength={500}
          className={fieldClassName()}
        />
        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        <button
          type="submit"
          disabled={saving}
          className="h-11 w-full rounded-xl bg-white text-sm font-semibold text-black disabled:opacity-60"
        >
          {saving ? "Saving" : "Save"}
        </button>
      </form>
    </LogDialog>
  );
}
