"use client";

import { useEffect, useRef } from "react";

export type TranscriptEntry = {
  id: string;
  speaker: "student" | "facilitator";
  roleLabel: string;
  content: string;
  interrupted?: boolean;
};

export function CallTranscript(props: {
  dispatch: string;
  entries: TranscriptEntry[];
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  useEffect(() => {
    const node = scroller.current;
    if (!node || !stick.current) return;
    node.scrollTop = node.scrollHeight;
  }, [props.entries, props.dispatch]);

  return (
    <div
      ref={scroller}
      onScroll={(event) => {
        const node = event.currentTarget;
        stick.current =
          node.scrollHeight - node.scrollTop - node.clientHeight < 80;
      }}
      className="mt-6 min-h-0 flex-1 space-y-5 overflow-y-auto pr-1"
    >
      <div>
        <p className="text-[11px] font-medium tracking-[0.16em] text-zinc-500">
          DISPATCH
        </p>
        <p className="mt-2 text-sm leading-6 text-zinc-200">{props.dispatch}</p>
      </div>
      {props.entries.map((entry) =>
        entry.speaker === "student" ? (
          <div key={entry.id} className="flex justify-end">
            <p className="max-w-[85%] rounded-2xl bg-[#2a2a2e] px-3.5 py-2.5 text-sm leading-6 text-zinc-100">
              {entry.content}
            </p>
          </div>
        ) : (
          <div key={entry.id}>
            <p className="text-[11px] font-medium tracking-[0.16em] text-zinc-500">
              {entry.roleLabel.toUpperCase()}
              {entry.interrupted ? " · INTERRUPTED" : ""}
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-200">
              {entry.content}
            </p>
          </div>
        ),
      )}
    </div>
  );
}
