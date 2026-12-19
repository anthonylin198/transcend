import Link from "next/link";
import { SessionList } from "@/features/ems/components/SessionList";
import {
  AmbulanceIcon,
  ArrowUpRightIcon,
  BoardsIcon,
} from "@/components/icons";
import { PRACTICE_MODES } from "@/lib/practiceModes";

const ICONS = {
  calls: AmbulanceIcon,
  boards: BoardsIcon,
} as const;

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col pt-12 sm:pt-14">
      <p className="text-[11px] font-medium tracking-[0.18em] text-zinc-500">
        TRAINING CENTER
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white">
        Practice before it counts.
      </h1>
      <p className="mt-3 max-w-xl text-[15px] text-zinc-400">
        Build confidence through realistic, voice-based training.
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {PRACTICE_MODES.map((mode) => {
          const Icon = ICONS[mode.icon];
          const calls = mode.icon === "calls";
          return (
            <Link
              key={mode.href}
              href={mode.href}
              className="flex min-h-56 flex-col rounded-2xl border border-[#2a2a2e] bg-[#141416] p-6 transition hover:border-zinc-600"
            >
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                  calls
                    ? "bg-[#3a2426] text-[#e7a0a4]"
                    : "bg-[#222838] text-[#9eb4e6]"
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <h2 className="mt-5 text-xl font-semibold tracking-tight text-white">
                {mode.title}
              </h2>
              <p className="mt-2 max-w-sm text-sm leading-6 text-zinc-400">
                {mode.description}
              </p>
              <span className="mt-auto flex items-center justify-between pt-8 text-sm font-medium text-white">
                Start training
                <ArrowUpRightIcon className="h-4 w-4 text-zinc-300" />
              </span>
            </Link>
          );
        })}
      </div>

      <div className="mt-8 border-t border-[#2a2a2e] pt-8">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-white">
            Recent sessions
          </h2>
          <Link
            href="/history"
            className="text-sm text-zinc-500 transition hover:text-zinc-300"
          >
            View history
          </Link>
        </div>
        <div className="mt-4">
          <SessionList limit={3} />
        </div>
      </div>

      <p className="mt-auto pt-16 text-center text-sm text-zinc-500">
        Prepare. Practice. Perform.
      </p>
    </div>
  );
}
