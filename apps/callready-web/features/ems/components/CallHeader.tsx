"use client";

import { LogoMark } from "@/components/icons";
import { formatCallNumber, formatElapsed } from "../types";

export function CallHeader(props: {
  callNumber: number;
  chiefComplaint: string;
  location: string;
  demographic: string;
  startedAt: number;
  now: number;
  connection: string;
}) {
  return (
    <header>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#f2555a] text-white">
            <LogoMark className="h-4 w-4" />
          </span>
          <span className="text-base font-semibold tracking-tight text-white">
            callready
          </span>
        </div>
        <div className="text-right">
          <p className="font-mono text-sm text-zinc-300">
            {formatElapsed(props.startedAt, props.now)}
          </p>
          <p className="text-[11px] text-zinc-500">{props.connection}</p>
        </div>
      </div>
      <p className="mt-4 text-[11px] font-medium tracking-[0.16em] text-zinc-500">
        CALL {formatCallNumber(props.callNumber)}
      </p>
      <h1 className="mt-1 text-xl font-semibold tracking-tight text-white sm:text-2xl">
        {props.chiefComplaint}
      </h1>
      <p className="mt-0.5 text-sm text-zinc-400">
        {props.location} · {props.demographic}
      </p>
    </header>
  );
}
