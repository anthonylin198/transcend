"use client";

import { useEffect, useRef } from "react";

export function ChatControls(props: {
  draft: string;
  pending: boolean;
  onDraft: (value: string) => void;
  onSubmit: () => void;
}) {
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!props.pending) input.current?.focus();
  }, [props.pending]);

  useEffect(() => {
    const node = input.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(node.scrollHeight, 160)}px`;
  }, [props.draft]);

  const canSend = !props.pending && props.draft.trim().length > 0;

  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSend) props.onSubmit();
      }}
    >
      <textarea
        ref={input}
        rows={1}
        value={props.draft}
        maxLength={2000}
        onChange={(event) => props.onDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            if (canSend) props.onSubmit();
          }
        }}
        placeholder="Type what you say or do"
        className="min-w-0 flex-1 resize-none rounded-xl border border-zinc-700 bg-transparent px-4 py-3 text-[15px] leading-6 text-white outline-none placeholder:text-zinc-600 focus:border-zinc-500"
      />
      <button
        type="submit"
        disabled={!canSend}
        className="rounded-xl bg-white px-4 py-3 text-sm font-semibold text-black transition hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-500"
      >
        Send
      </button>
    </form>
  );
}
