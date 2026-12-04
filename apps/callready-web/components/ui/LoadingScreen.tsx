export function LoadingScreen({
  label = "Setting up your experience",
}: {
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[#0e0e10] px-6"
    >
      <span
        aria-hidden="true"
        className="h-7 w-7 animate-spin rounded-full border-2 border-zinc-800 border-t-[#f2555a] motion-reduce:animate-none"
      />
      <p className="text-sm text-zinc-400">{label}</p>
    </div>
  );
}
