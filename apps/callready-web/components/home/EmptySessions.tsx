import { ClockIcon } from "@/components/icons";

export function EmptySessions() {
  return (
    <div className="rounded-2xl border border-[#2a2a2e] px-6 py-14 text-center">
      <ClockIcon className="mx-auto h-5 w-5 text-zinc-500" />
      <p className="mt-4 text-sm text-zinc-300">No training sessions yet.</p>
      <p className="mt-1 text-sm text-zinc-500">
        Your completed sessions will appear here.
      </p>
    </div>
  );
}
