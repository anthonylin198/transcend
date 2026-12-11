import assert from "node:assert/strict";
import { test } from "vitest";
import { CALL_TYPES } from "../../../lib/callTypes.ts";
import { readFileSync } from "node:fs";
import {
  initialRealtimeState,
  mergeTranscript,
  reduceRealtimeEvent,
  shouldCreateResponseAfterTools,
} from "./events.ts";

test("final transcripts are stored once and late deltas are ignored", () => {
  let state = initialRealtimeState();
  state = reduceRealtimeEvent(state, {
    type: "conversation.item.input_audio_transcription.completed",
    item_id: "item-1",
    transcript: "Scene is safe.",
  }).state;
  const late = reduceRealtimeEvent(state, {
    type: "conversation.item.input_audio_transcription.delta",
    item_id: "item-1",
    delta: " again",
  });
  assert.equal(late.effects.length, 0);
  assert.equal(late.state.lines[0]?.content, "Scene is safe.");
  const repeat = reduceRealtimeEvent(state, {
    type: "conversation.item.input_audio_transcription.completed",
    item_id: "item-1",
    transcript: "Scene is safe.",
  });
  assert.equal(
    repeat.effects.some((effect) => effect.type === "persist"),
    false,
  );
});

test("a final transcript can arrive before deltas", () => {
  const first = reduceRealtimeEvent(initialRealtimeState(), {
    type: "conversation.item.input_audio_transcription.completed",
    item_id: "item-2",
    transcript: "I am checking the airway.",
  });
  assert.equal(
    first.effects.filter((effect) => effect.type === "persist").length,
    1,
  );
  const delta = reduceRealtimeEvent(first.state, {
    type: "conversation.item.input_audio_transcription.delta",
    item_id: "item-2",
    delta: "partial",
  });
  assert.equal(delta.state.lines[0]?.content, "I am checking the airway.");
});

test("interrupted facilitator audio is marked and not persisted twice", () => {
  let state = initialRealtimeState();
  state = reduceRealtimeEvent(state, {
    type: "response.created",
    response: { id: "resp-1" },
  }).state;
  state = reduceRealtimeEvent(state, {
    type: "response.output_audio_transcript.delta",
    response_id: "resp-1",
    item_id: "msg-1",
    delta: "The airway is",
  }).state;
  state = reduceRealtimeEvent(state, {
    type: "input_audio_buffer.speech_started",
  }).state;
  const done = reduceRealtimeEvent(state, {
    type: "response.done",
    response: { id: "resp-1", status: "cancelled" },
  });
  const persisted = done.effects.filter((effect) => effect.type === "persist");
  assert.equal(persisted.length, 1);
  if (persisted[0]?.type !== "persist")
    throw new Error("expected a transcript");
  assert.equal(persisted[0].line.interrupted, true);
  assert.equal(persisted[0].line.content, "The airway is");
  const again = reduceRealtimeEvent(done.state, {
    type: "response.done",
    response: { id: "resp-1", status: "cancelled" },
  });
  assert.equal(
    again.effects.some((effect) => effect.type === "persist"),
    false,
  );
});

test("tool results are returned once, in either event order", () => {
  let state = initialRealtimeState();
  state = reduceRealtimeEvent(state, {
    type: "response.created",
    response: { id: "resp-2" },
  }).state;
  const afterArgs = reduceRealtimeEvent(state, {
    type: "response.function_call_arguments.done",
    response_id: "resp-2",
    call_id: "call-1",
    name: "get_findings",
    arguments: '{"findingIds":["primary.airway"]}',
  });
  assert.equal(afterArgs.effects.length, 0);
  const afterDone = reduceRealtimeEvent(afterArgs.state, {
    type: "response.done",
    response: { id: "resp-2", status: "completed" },
  });
  const tools = afterDone.effects.find(
    (effect) => effect.type === "execute_tools",
  );
  assert.equal(tools?.type, "execute_tools");
  if (tools?.type === "execute_tools") assert.equal(tools.calls.length, 1);

  let reversed = initialRealtimeState();
  reversed = reduceRealtimeEvent(reversed, {
    type: "response.done",
    response: { id: "resp-3", status: "completed" },
  }).state;
  const lateTool = reduceRealtimeEvent(reversed, {
    type: "response.function_call_arguments.done",
    response_id: "resp-3",
    call_id: "call-2",
    name: "get_vitals",
    arguments: "{}",
  });
  assert.equal(
    lateTool.effects.filter((effect) => effect.type === "execute_tools").length,
    1,
  );
  const duplicate = reduceRealtimeEvent(lateTool.state, {
    type: "response.function_call_arguments.done",
    response_id: "resp-3",
    call_id: "call-2",
    name: "get_vitals",
    arguments: "{}",
  });
  assert.equal(duplicate.effects.length, 0);
  assert.equal(
    shouldCreateResponseAfterTools({
      userSpeaking: true,
      responseInProgress: false,
    }),
    false,
  );
  assert.equal(
    shouldCreateResponseAfterTools({
      userSpeaking: false,
      responseInProgress: false,
    }),
    true,
  );
});

test("saved messages replace partial drafts with the same id", () => {
  const merged = mergeTranscript(
    [{ providerItemId: "item-1", content: "final" }],
    [
      {
        providerItemId: "item-1",
        speaker: "student",
        roleLabel: "Student",
        content: "partial",
        interrupted: false,
        status: "partial",
        source: "input_transcription",
      },
      {
        providerItemId: "item-2",
        speaker: "student",
        roleLabel: "Student",
        content: "still talking",
        interrupted: false,
        status: "partial",
        source: "input_transcription",
      },
    ],
  );
  assert.equal(merged.length, 2);
  assert.equal(
    merged[1] && "content" in merged[1] ? merged[1].content : "",
    "still talking",
  );
});

test("scenario categories are selectable call types", () => {
  const scenario = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../packages/convex-backend/convex/ems/scenarios/medical/respiratory/asthma-001.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as { categories: string[] };
  const ids = new Set(CALL_TYPES.map((callType) => callType.id));
  for (const category of scenario.categories) {
    assert.equal(ids.has(category as (typeof CALL_TYPES)[number]["id"]), true);
  }
});
