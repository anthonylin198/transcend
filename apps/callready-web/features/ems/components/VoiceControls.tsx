"use client";

import type { ReactNode } from "react";
import type { VoicePhase } from "../realtime/events";

const PHASE_LABEL: Record<VoicePhase, string> = {
  connecting: "Connecting",
  listening: "Listening to you",
  processing: "Processing",
  retrieving: "Retrieving findings",
  speaking: "Speaking",
  disconnected: "Disconnected",
  error: "Connection problem",
};

export function VoiceControls(props: {
  phase: VoicePhase;
  muted: boolean;
  audioMuted: boolean;
  typing: boolean;
  draft: string;
  onDraft: (value: string) => void;
  onSubmitText: () => void;
  onToggleMic: () => void;
  onToggleAudio: () => void;
  onToggleTyping: () => void;
}) {
  const live = props.phase === "listening" || props.phase === "speaking";
  return (
    <div className="mt-4">
      <Waveform
        active={
          live || props.phase === "processing" || props.phase === "retrieving"
        }
      />
      <div className="mt-3 text-center">
        <p className="flex items-center justify-center gap-2 text-sm text-zinc-100">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              props.phase === "listening" ? "bg-emerald-400" : "bg-zinc-600"
            }`}
          />
          {props.muted && props.phase === "listening"
            ? "Microphone muted"
            : PHASE_LABEL[props.phase]}
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          Speak naturally. No need to press anything.
        </p>
      </div>
      <div className="mt-4 flex items-start justify-center gap-6">
        <RoundButton
          label={props.muted ? "Unmute mic" : "Mute mic"}
          pressed={props.muted}
          onClick={props.onToggleMic}
        >
          <MicIcon />
        </RoundButton>
        <RoundButton
          label={props.audioMuted ? "Unmute audio" : "Audio"}
          pressed={props.audioMuted}
          onClick={props.onToggleAudio}
        >
          <SpeakerIcon off={props.audioMuted} />
        </RoundButton>
        <RoundButton
          label="Type"
          pressed={props.typing}
          onClick={props.onToggleTyping}
        >
          <KeyboardIcon />
        </RoundButton>
      </div>
      {props.typing ? (
        <form
          className="mt-4 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            props.onSubmitText();
          }}
        >
          <input
            value={props.draft}
            onChange={(event) => props.onDraft(event.target.value)}
            placeholder="Type what you would say or do"
            className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-transparent px-3 py-2 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-zinc-500"
          />
          <button
            type="submit"
            className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-black"
          >
            Send
          </button>
        </form>
      ) : null}
    </div>
  );
}

function RoundButton(props: {
  label: string;
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="w-16 text-center"
      aria-pressed={props.pressed}
    >
      <span
        className={`mx-auto flex h-11 w-11 items-center justify-center rounded-full ${
          props.pressed
            ? "bg-zinc-200 text-black"
            : "bg-[#2a2a2e] text-zinc-200"
        }`}
      >
        {props.children}
      </span>
      <span className="mt-1.5 block text-[11px] text-zinc-500">
        {props.label}
      </span>
    </button>
  );
}

function Waveform(props: { active: boolean }) {
  const heights = [6, 10, 16, 12, 22, 18, 28, 20, 26, 14, 22, 10, 16, 8, 12];
  return (
    <div
      className="flex h-10 items-center justify-center gap-[3px]"
      aria-hidden="true"
    >
      {heights.map((height, index) => (
        <span
          key={index}
          className={`w-[3px] origin-center rounded-full bg-[#e25b63] ${
            props.active ? "ems-wave" : "opacity-60"
          }`}
          style={{
            height,
            animationDelay: `${index * 70}ms`,
          }}
        />
      ))}
    </div>
  );
}

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
      <rect
        x="9"
        y="3.5"
        width="6"
        height="10"
        rx="3"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M7 11a5 5 0 0 0 10 0M12 16v4"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SpeakerIcon(props: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        d="M4.5 10v4h3l4 3V7l-4 3h-3Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      {props.off ? (
        <path
          d="M16 10l4 4m0-4-4 4"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M16 9.5a4 4 0 0 1 0 5"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

function KeyboardIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
      <rect
        x="3.5"
        y="6"
        width="17"
        height="12"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M7 10h.01M10 10h.01M13 10h.01M16 10h.01M8 13h8"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}
