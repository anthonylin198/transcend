"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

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
  replying?: boolean;
  layout?: "live" | "review";
}) {
  const review = props.layout === "review";
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  useLayoutEffect(() => {
    if (review) return;
    const node = scroller.current;
    if (!node || !stick.current) return;
    node.scrollTop = node.scrollHeight;
  }, [props.entries, props.dispatch, props.replying, review]);

  useEffect(() => {
    const node = scroller.current;
    const inner = content.current;
    if (!node || !inner) return;
    const observer = new ResizeObserver(() => {
      if (stick.current) node.scrollTop = node.scrollHeight;
    });
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  const body = (
    <>
      <div>
        <p className="text-[11px] font-medium tracking-[0.16em] text-zinc-500">
          DISPATCH
        </p>
        <p className="mt-2 text-[15px] leading-7 text-zinc-200">
          {props.dispatch}
        </p>
      </div>
      {review && props.entries.length === 0 ? (
        <p className="text-sm text-zinc-500">
          No conversation was recorded for this call.
        </p>
      ) : null}
      {props.entries.map((entry) =>
        entry.speaker === "student" ? (
          <div key={entry.id} className="flex justify-end">
            <p className="max-w-[80%] whitespace-pre-wrap rounded-2xl bg-[#2a2a2e] px-4 py-2.5 text-[15px] leading-7 text-zinc-100">
              {entry.content}
            </p>
          </div>
        ) : (
          <div key={entry.id}>
            <p className="text-[11px] font-medium tracking-[0.16em] text-zinc-500">
              {entry.roleLabel.toUpperCase()}
              {entry.interrupted ? " · INTERRUPTED" : ""}
            </p>
            <p className="mt-2 whitespace-pre-wrap text-[15px] leading-7 text-zinc-200">
              {entry.content}
            </p>
          </div>
        ),
      )}
      {props.replying ? (
        <div aria-live="polite">
          <p className="text-[11px] font-medium tracking-[0.16em] text-zinc-500">
            FACILITATOR
          </p>
          <p className="mt-2 flex gap-1" aria-label="Facilitator is replying">
            {[0, 1, 2].map((dot) => (
              <span
                key={dot}
                className="h-1.5 w-1.5 animate-pulse rounded-full bg-zinc-500"
                style={{ animationDelay: `${dot * 200}ms` }}
              />
            ))}
          </p>
        </div>
      ) : null}
    </>
  );

  if (review) {
    return <div className="mt-8 space-y-6">{body}</div>;
  }

  return (
    <div
      ref={scroller}
      onScroll={(event) => {
        const node = event.currentTarget;
        stick.current =
          node.scrollHeight - node.scrollTop - node.clientHeight < 80;
      }}
      className="min-h-0 flex-1 overflow-y-auto"
    >
      <div
        ref={content}
        className="mx-auto w-full max-w-3xl space-y-6 px-5 py-6 sm:px-8"
      >
        {body}
      </div>
    </div>
  );
}
