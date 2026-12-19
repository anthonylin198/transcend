"use client";

import Link from "next/link";
import { api, useQuery } from "@transcend/convex";
import { EmptySessions } from "@/components/home/EmptySessions";
import { formatCallNumber } from "../types";

export function SessionList(props: { limit?: number }) {
  const sessions = useQuery(api.ems.sessions.list, {
    limit: props.limit ?? 20,
  });
  if (sessions === undefined) return null;
  if (sessions.length === 0) return <EmptySessions />;
  return (
    <div className="divide-y divide-[#2a2a2e] border-y border-[#2a2a2e]">
      {sessions.map((session) => (
        <Link
          key={session.sessionId}
          href={`/calls/${session.sessionId}`}
          className="flex items-baseline justify-between gap-4 py-4"
        >
          <span>
            <span className="block text-sm font-medium text-white">
              {session.dispatch.chiefComplaint}
            </span>
            <span className="mt-1 block text-sm text-zinc-500">
              {formatCallNumber(session.callNumber)} ·{" "}
              {session.dispatch.location} · {session.dispatch.demographic}
            </span>
          </span>
          <span className="shrink-0 text-sm text-zinc-400">
            {session.status === "completed" && session.overallScore !== null
              ? session.overallScore
              : session.status === "active"
                ? "In progress"
                : session.status === "completed"
                  ? "Evaluating"
                  : "Left early"}
          </span>
        </Link>
      ))}
    </div>
  );
}
