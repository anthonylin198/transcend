"use client";

export function CompleteCallDialog(props: {
  open: boolean;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!props.open) return null;
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="complete-call-title"
        className="w-full max-w-md rounded-2xl border border-[#2a2a2e] bg-[#161618] p-5"
      >
        <h2
          id="complete-call-title"
          className="text-base font-semibold text-white"
        >
          Complete this call?
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
          Are you sure you want to complete this call? Your performance will be
          evaluated based on your assessment and actions.
        </p>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={props.onCancel}
            className="flex-1 rounded-lg border border-zinc-700 px-3 py-2.5 text-sm text-zinc-200"
          >
            Keep going
          </button>
          <button
            type="button"
            onClick={props.onConfirm}
            disabled={props.pending}
            className="flex-1 rounded-lg bg-white px-3 py-2.5 text-sm font-semibold text-black disabled:opacity-60"
          >
            {props.pending ? "Finishing..." : "Complete call"}
          </button>
        </div>
      </div>
    </div>
  );
}
