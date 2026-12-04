import Link from "next/link";
import { EmptySessions } from "@/components/home/EmptySessions";

export default function HistoryPage() {
  return (
    <div className="pt-12 sm:pt-14">
      <Link
        href="/home"
        className="text-sm text-zinc-500 transition hover:text-zinc-300"
      >
        Training center
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white">
        History
      </h1>
      <p className="mt-3 text-sm text-zinc-400">
        Completed sessions will show up here.
      </p>
      <div className="mt-8">
        <EmptySessions />
      </div>
    </div>
  );
}
