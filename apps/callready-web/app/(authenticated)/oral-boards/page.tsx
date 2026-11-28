"use client";

import Link from "next/link";

export default function OralBoardsPage() {
  const startBoard = () => {
    // The board session is not connected yet.
  };

  return (
    <div className="pt-12 sm:pt-14">
      <Link
        href="/home"
        className="text-sm text-zinc-500 transition hover:text-zinc-300"
      >
        Training center
      </Link>
      <div className="mt-4 max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight text-white">
          Oral Boards
        </h1>
        <p className="mt-3 text-sm text-zinc-400">
          Practice interview questions and develop confident, thoughtful
          responses.
        </p>
        <button
          type="button"
          onClick={startBoard}
          className="mt-8 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-zinc-200"
        >
          Start board
        </button>
      </div>
    </div>
  );
}
