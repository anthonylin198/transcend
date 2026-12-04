import { AppHeader } from "@/components/layout/AppHeader";

export function AppFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#0e0e10] text-zinc-100">
      <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-5 py-6 sm:px-8 sm:py-8">
        <AppHeader />
        <div className="flex flex-1 flex-col">{children}</div>
      </div>
    </div>
  );
}
