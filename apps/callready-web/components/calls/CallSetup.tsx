"use client";

import { useState } from "react";
import { CALL_TYPES, type CallTypeId } from "@/lib/callTypes";

const ALL_CALL_TYPE_IDS = CALL_TYPES.map((callType) => callType.id);

export function CallSetup() {
  const [selectedIds, setSelectedIds] =
    useState<CallTypeId[]>(ALL_CALL_TYPE_IDS);
  const allSelected = selectedIds.length === CALL_TYPES.length;

  const toggle = (id: CallTypeId) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  const startCall = () => {
    // The practice session is not connected yet.
  };

  return (
    <div className="mt-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium text-zinc-200">Call types</h2>
          <p className="mt-1 text-sm text-zinc-500">
            {selectedIds.length} selected
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setSelectedIds(allSelected ? [] : [...ALL_CALL_TYPE_IDS])
          }
          className="text-sm text-zinc-400 transition hover:text-white"
        >
          {allSelected ? "Clear" : "Select all"}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {CALL_TYPES.map((callType) => {
          const selected = selectedIds.includes(callType.id);
          return (
            <button
              key={callType.id}
              type="button"
              aria-pressed={selected}
              onClick={() => toggle(callType.id)}
              className={
                selected
                  ? "rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-black"
                  : "rounded-full border border-zinc-700 px-3.5 py-1.5 text-sm text-zinc-300 transition hover:border-zinc-500"
              }
            >
              {callType.label}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={startCall}
        disabled={selectedIds.length === 0}
        className="mt-8 w-full rounded-lg bg-white px-3 py-2.5 text-sm font-semibold text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
      >
        Start call
      </button>
    </div>
  );
}
