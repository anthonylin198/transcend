"use client";

import { useState } from "react";
import {
  INTERVIEW_FORMATS,
  INTERVIEW_SERVICES,
  type InterviewFormatId,
  type InterviewServiceId,
} from "@/lib/interviews";

export function InterviewSetup() {
  const [serviceId, setServiceId] = useState<InterviewServiceId>("ambulance");
  const [formatId, setFormatId] = useState<InterviewFormatId>("oral-board");

  const startInterview = () => {
    // The interview session is not connected yet.
  };

  return (
    <div className="mt-8">
      <h2 className="text-sm font-medium text-zinc-200">Service</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {INTERVIEW_SERVICES.map((service) => {
          const selected = service.id === serviceId;
          return (
            <button
              key={service.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setServiceId(service.id)}
              className={
                selected
                  ? "rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-black"
                  : "rounded-full border border-zinc-700 px-3.5 py-1.5 text-sm text-zinc-300 transition hover:border-zinc-500"
              }
            >
              {service.label}
            </button>
          );
        })}
      </div>

      <h2 className="mt-8 text-sm font-medium text-zinc-200">Format</h2>
      <div className="mt-3 grid gap-3">
        {INTERVIEW_FORMATS.map((format) => {
          const selected = format.id === formatId;
          return (
            <button
              key={format.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setFormatId(format.id)}
              className={`rounded-2xl border px-4 py-4 text-left transition ${
                selected
                  ? "border-white bg-[#141416]"
                  : "border-[#2a2a2e] bg-[#141416] hover:border-zinc-600"
              }`}
            >
              <span className="block text-base font-medium text-white">
                {format.title}
              </span>
              <span className="mt-1 block text-sm leading-6 text-zinc-400">
                {format.description}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={startInterview}
        className="mt-8 w-full rounded-lg bg-white px-3 py-2.5 text-sm font-semibold text-black transition hover:bg-zinc-200"
      >
        Start interview
      </button>
    </div>
  );
}
