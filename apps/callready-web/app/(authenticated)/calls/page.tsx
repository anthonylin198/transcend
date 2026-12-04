import Link from "next/link";
import { CallSetup } from "@/components/calls/CallSetup";

export default function CallsPage() {
  return (
    <div className="pt-12 sm:pt-14">
      <Link
        href="/home"
        className="text-sm text-zinc-500 transition hover:text-zinc-300"
      >
        Training center
      </Link>
      <div className="mt-4 max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight text-white">
          EMS Calls
        </h1>
        <p className="mt-3 text-sm text-zinc-400">
          Choose the kinds of calls you want. Everything starts selected.
        </p>
        <CallSetup />
      </div>
    </div>
  );
}
