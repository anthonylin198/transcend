"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuthActions } from "@convex-dev/auth/react";
import { LogoMark, UserIcon } from "@/components/icons";

export function AppHeader() {
  const { signOut } = useAuthActions();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="flex items-center justify-between">
      <Link href="/home" className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#f2555a] text-white">
          <LogoMark className="h-[18px] w-[18px]" />
        </span>
        <span className="text-xl font-semibold tracking-tight text-white">
          callready
        </span>
      </Link>
      <div className="relative">
        <button
          type="button"
          aria-label="Account"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 transition hover:text-zinc-200"
        >
          <UserIcon className="h-6 w-6" />
        </button>
        {open ? (
          <div className="absolute right-0 z-10 mt-2 w-36 rounded-xl border border-zinc-800 bg-[#161618] p-1">
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className="w-full rounded-lg px-3 py-2 text-left text-sm text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-60"
            >
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
