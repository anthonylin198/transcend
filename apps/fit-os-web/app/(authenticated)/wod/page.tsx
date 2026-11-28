"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api, useQuery } from "@transcend/convex";
import { WodDisplay } from "@/components/workouts/WodDisplay";
import {
  addDays,
  dayDateLabel,
  parseDateKey,
  startOfDay,
  toDateKey,
} from "@/lib/dates";
import { scheduledSlug } from "@/lib/schedule";
import type { StoredWod } from "@/lib/wod";

function WodScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get("date");
  const today = startOfDay(new Date());
  const selected = (requested && parseDateKey(requested)) || today;
  const dayKey = toDateKey(selected);
  const schedule = useQuery(api.wods.getWodSchedule.getWodSchedule);
  const slug = schedule
    ? scheduledSlug(schedule.wodSlugs, selected, schedule.cycleStart)
    : undefined;
  const wodDoc = useQuery(api.wods.getWod.getWod, slug ? { slug } : "skip");
  const loading =
    schedule === undefined || (slug != null && wodDoc === undefined);

  function shiftDay(amount: number) {
    const next = toDateKey(addDays(selected, amount));
    router.replace(`/wod?date=${next}`);
  }

  const wod: StoredWod | null = wodDoc
    ? {
        slug: wodDoc.slug,
        title: wodDoc.title,
        category: wodDoc.category,
        date: wodDoc.date,
        sections: wodDoc.sections,
      }
    : null;

  return (
    <div className="mx-auto w-full max-w-3xl px-6 pb-16 pt-6 sm:px-10">
      <header className="flex min-h-14 items-center justify-between gap-4">
        <Link
          href="/home"
          className="text-sm font-medium text-zinc-400 hover:text-white"
        >
          ← Home
        </Link>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => shiftDay(-1)}
            className="px-2 py-2 text-lg text-white"
          >
            ‹
          </button>
          <p className="min-w-40 text-center text-base font-semibold">
            {dayDateLabel(selected)}
          </p>
          <button
            type="button"
            aria-label="Next day"
            onClick={() => shiftDay(1)}
            className="px-2 py-2 text-lg text-white"
          >
            ›
          </button>
        </div>
      </header>
      <div className="mt-8">
        {wod ? (
          <WodDisplay key={dayKey} wod={wod} />
        ) : (
          <p className="text-zinc-500">
            {loading ? "Loading" : "No workout yet"}
          </p>
        )}
      </div>
    </div>
  );
}

export default function WodPage() {
  return (
    <Suspense fallback={<p className="px-6 pt-8 text-zinc-500">Loading</p>}>
      <WodScreen />
    </Suspense>
  );
}
