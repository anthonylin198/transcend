"use client";

import { useState } from "react";
import { useAuthActions } from "@convex-dev/auth/react";
import { LogoMark } from "@/components/icons";
import { getSignInErrorMessage } from "@/lib/auth";

export default function SignInPage() {
  const { signIn } = useAuthActions();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email || !password || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("email", email.trim());
      formData.append("password", password);
      formData.append("flow", "signIn");
      await signIn("password", formData);
    } catch (submitError) {
      setError(getSignInErrorMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  const disableSubmit = submitting || !email.trim() || !password;

  return (
    <main className="flex min-h-screen flex-col bg-[#0e0e10] px-5 py-10">
      <form
        onSubmit={(event) => void onSubmit(event)}
        className="m-auto w-full max-w-md space-y-8"
      >
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#f2555a] text-white">
              <LogoMark className="h-[18px] w-[18px]" />
            </span>
            <h1 className="text-xl font-semibold tracking-tight text-white">
              callready
            </h1>
          </div>
          <p className="mt-6 text-sm text-zinc-400">Sign in to practice.</p>
        </div>

        <div className="space-y-3">
          <input
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            type="email"
            autoComplete="email"
            placeholder="Email"
            className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2.5 text-zinc-100 outline-none ring-zinc-500 placeholder:text-zinc-600 focus:ring-2"
            disabled={submitting}
          />
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            autoComplete="current-password"
            placeholder="Password"
            className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2.5 text-zinc-100 outline-none ring-zinc-500 placeholder:text-zinc-600 focus:ring-2"
            disabled={submitting}
          />
        </div>

        {error ? <p className="text-sm text-red-300">{error}</p> : null}

        <button
          type="submit"
          disabled={disableSubmit}
          className="w-full rounded-lg bg-white px-3 py-2.5 text-sm font-semibold text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
        >
          {submitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  );
}
