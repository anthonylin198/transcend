# EMS call simulation

CallReady's first training experience is a hands-free BLS medical assessment. The student talks. A realtime voice model plays the instructor, the patient, and dispatch. Convex decides what the patient is actually doing.

This is simulated training. It is not medical direction, a protocol, or an NREMT score.

## Architecture

Four pieces stay separate:

| Piece                | Responsibility                                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------------- |
| Scenario JSON        | Authored patient, findings, vitals, interventions, transitions, and the evaluation checklist.               |
| Simulation engine    | The only thing that may reveal a finding or change the patient's state.                                     |
| Realtime facilitator | Hears the student, calls tools, and speaks the tool results. It does not invent clinical facts.             |
| Debrief evaluator    | A separate text model reads the finished transcript, events, and scenario, then writes a structured review. |

```mermaid
flowchart LR
  Browser["Browser<br/>mic, WebRTC, transcript UI"]
  Realtime["OpenAI Realtime<br/>gpt-realtime-2.1-mini"]
  Convex["Convex<br/>auth, engine, transcript, debrief"]
  Scenario["Scenario JSON<br/>server only"]

  Browser -->|"WebRTC audio + events"| Realtime
  Browser -->|"authenticated functions"| Convex
  Convex --> Scenario
  Realtime -->|"tool call relayed by the browser"| Browser
  Browser -->|"validated tool call"| Convex
```

The browser never receives the scenario file. During a call it receives the dispatch complaint, location, and a demographic line such as "17-year-old male". The internal title, including the suspected diagnosis, is returned only after the call is completed.

Client-relayed tool calls and transcripts are not tamper-proof. A student can inspect network traffic. That is acceptable for self-directed practice. It is not appropriate for a high-stakes exam. A later version can move tool execution to a server-side Realtime sideband if that guarantee is required. V1 does not keep a Convex action attached to a live socket; Convex actions are not a place to hold an open WebRTC connection.

Convex Agent and the Convex AI Gateway are not used. The live call needs the Realtime API's native speech-to-speech path, and the debrief is one structured text request. Adding an agent component, extra tables, or a gateway would not make that smaller. The OpenAI key stays in the Convex deployment environment.

The voice path is direct WebRTC, not the OpenAI Agents SDK. The SDK hides the event stream this feature has to handle: interruptions, transcript finals, and tool results that must be checked by Convex before they are spoken.

## Call lifecycle

```mermaid
sequenceDiagram
  participant Student
  participant Browser
  participant Convex
  participant Realtime
  Student->>Browser: Start call
  Browser->>Convex: create session for the selected categories
  Convex-->>Browser: session id and public dispatch
  Browser->>Convex: mint ephemeral client secret
  Convex->>Realtime: POST /v1/realtime/client_secrets
  Browser->>Realtime: WebRTC offer to /v1/realtime/calls
  Realtime-->>Student: dispatch, then listens
  Student->>Realtime: speaks an assessment
  Realtime-->>Browser: function call on the data channel
  Browser->>Convex: execute tool for this session
  Convex-->>Browser: authored finding or state change
  Browser->>Realtime: function result, then response.create
  Realtime-->>Student: speaks only that result
  Browser->>Convex: append final transcript lines and token usage
  Student->>Browser: Complete call
  Browser->>Convex: close, flush transcript, complete session
  Convex->>Convex: one debrief action
  Convex-->>Student: saved evaluation
```

1. The setup screen sends the selected category ids.
2. Convex picks a random registered scenario that matches at least one category. A second click within 15 seconds returns the same active session instead of opening another billable call.
3. The browser opens `/calls/{sessionId}` and asks Convex for a short-lived Realtime client secret. The permanent API key never goes to the browser.
4. The browser captures the microphone, plays a short two-tone dispatch sound, and asks the model to speak the dispatch once.
5. Semantic voice activity detection with low eagerness lets the student pause, list several ideas, and correct a sentence without being cut off. Speaking while the model is talking interrupts playback.
6. Tool calls are validated and applied to the session's engine state. The same tool-call id returns the stored result and does not give a medication twice.
7. Final transcript lines are stored as separate documents. Partial deltas stay in the browser until a final event arrives.
8. Complete call closes the peer connection, stops the microphone, waits up to about a second for a last transcript, and schedules one debrief.
9. Leaving the page abandons the session and releases the microphone. Refreshing or reconnecting keeps the same patient state and recent transcript. It does not rewind the patient to the initial vitals.

No matching scenario shows an empty state on the setup screen. There is no live checklist during the call. The checklist is part of the debrief.

## Repository map

Frontend, in `apps/callready-web`:

| Path                                             | Role                                       |
| ------------------------------------------------ | ------------------------------------------ |
| `app/(authenticated)/calls/page.tsx`             | Category setup.                            |
| `app/(authenticated)/calls/[sessionId]/page.tsx` | Active call or saved debrief.              |
| `components/calls/CallSetup.tsx`                 | Start button.                              |
| `features/ems/components/ActiveCall.tsx`         | Call screen and completion.                |
| `features/ems/components/CallDebrief.tsx`        | Evaluation layout.                         |
| `features/ems/hooks/useEMSRealtime.ts`           | WebRTC lifecycle, tools, mute, text input. |
| `features/ems/realtime/events.ts`                | Pure transcript and tool-event reducer.    |
| `lib/realtime/webrtc.ts`                         | Peer connection and microphone cleanup.    |
| `lib/realtime/audio.ts`                          | Dispatch tone.                             |

Backend, in `packages/convex-backend/convex/ems`:

| Path               | Role                                                          |
| ------------------ | ------------------------------------------------------------- |
| `scenarios/`       | JSON files, validation, and the registry.                     |
| `engine.ts`        | Findings, actions, vitals, and transitions.                   |
| `prompts.ts`       | Facilitator instructions, tool schemas, debrief instructions. |
| `config.ts`        | Model names, VAD, limits, and price estimates.                |
| `evaluation.ts`    | Debrief schema, validation, and scoring rubric.               |
| `sessions.ts`      | Start, complete, abandon, retry, history.                     |
| `tools.ts`         | Authenticated tool execution.                                 |
| `transcripts.ts`   | Final transcript rows.                                        |
| `realtime.ts`      | Mints the ephemeral client secret.                            |
| `debriefAction.ts` | One text-model evaluation.                                    |
| `usage.ts`         | Token totals and estimated cost.                              |

Tests live in `packages/convex-backend/ems/simulation.test.ts` and `apps/callready-web/features/ems/realtime/events.test.ts`. They do not call OpenAI.

## Local setup

From the repository root, the web app is already started with the rest of the monorepo:

```sh
pnpm dev
```

CallReady is [http://localhost:3003](http://localhost:3003). Convex functions live in `packages/convex-backend`. `convex dev` deploys them to the shared dev deployment named in that package's `.env.local`.

Set these on the Convex deployment, not in the Next.js bundle:

```sh
cd packages/convex-backend
npx convex env set OPENAI_API_KEY sk-...
npx convex env set EMS_REALTIME_MODEL gpt-realtime-2.1-mini
npx convex env set EMS_DEBRIEF_MODEL gpt-4.1-mini
npx convex env set EMS_TRANSCRIPTION_MODEL gpt-4o-mini-transcribe
```

Only `OPENAI_API_KEY` is required. The model variables have those defaults. `gpt-4.1-mini` is the debrief default because it is an inexpensive text model with structured output. `gpt-5-mini` is shut down and is not used.

`NEXT_PUBLIC_CONVEX_URL` in `apps/callready-web/.env` points the browser at Convex. Do not put the OpenAI key there.

```sh
pnpm test:ems
```

That runs the engine tests and the realtime event tests. There is no microphone and no paid API call in that suite.

To try the voice path, sign in, open EMS Calls, leave Respiratory or Pediatric selected, and press Start call. Allow the microphone. The dispatch should play without another click. Speak in full sentences, pause briefly, interrupt the instructor, ask for several findings at once, obtain vitals, apply oxygen, reassess, give a radio report, and press Complete call.

Run one strong assessment and one intentionally incomplete assessment. The debrief should treat them differently. Confirm mute, unmute, and the text field, which sends a line into the same Realtime conversation.

## Adding a scenario

Adding a respiratory case should mean a new JSON file and one import. Do not add asthma-specific branches to `engine.ts`.

1. Copy the shape of `convex/ems/scenarios/medical/respiratory/asthma-001.json` into a new file under `scenarios/medical/` or `scenarios/trauma/`.
2. Set a new `id`, `version`, `categories`, and public `dispatch`. The dispatch message must not contain the diagnosis or the internal `title`.
3. Fill patient, scene, impression, orientation, primary assessment, OPQRST, SAMPLE, and secondary assessment. Use `null` when a finding was not authored. An empty list means "none", such as no environmental hazards. `null` means "not specified", and the engine will say so instead of calling it normal.
4. Put every vital set in `patientStates`. `initialStateId` defaults to `"initial"` and must exist. Do not add a deterioration state unless you mean the student to be able to reach it.
5. List interventions the evaluation should recognize. `aliases` are the words the model may use (`oxygen`, `nrb`, `als`). `sourceParameters` are the scenario's expectation, such as 15 LPM by non-rebreather. They are not a universal protocol.
6. Add `stateTransitions` only for changes you authored. `authoredAssumption: true` means the change is a simulation choice, not a clinical law. V1 applies transitions whose `trigger` is `"reassessment"` and whose `requiredActions` were performed or delegated. Discussing a treatment does not count. Asking for vitals again does not count.
7. `scene.additionalResourcesExpected` is an educational expectation. The facilitator will not announce it. Put visible scene facts in the other scene fields.
8. Add `evaluation.checklist` items and `criticalActionIds`. Critical ids must be intervention ids.
9. Import the file from `scenarios/registry.ts` and pass it through `validateScenario`.
10. Run `pnpm --filter @transcend/convex test`.

Category ids must match `apps/callready-web/lib/callTypes.ts`, or the setup screen cannot select them.

Minimal template:

```json
{
  "schemaVersion": 1,
  "version": 1,
  "id": "example-001",
  "title": "Internal title, hidden until the debrief",
  "categories": ["respiratory"],
  "assessmentType": "medical",
  "providerLevel": "BLS",
  "difficulty": "beginner",
  "dispatch": {
    "chiefComplaint": "Difficulty breathing",
    "location": "Private residence",
    "message": "You are called to a private residence for a patient with difficulty breathing."
  },
  "patient": {
    "name": "Alex",
    "age": 40,
    "sex": "female",
    "location": "Living room"
  },
  "scene": {
    "safe": true,
    "environmentalHazards": [],
    "patientCount": 1,
    "natureOfIllness": "Difficulty breathing",
    "additionalResourcesExpected": [],
    "extricationRequired": false,
    "spinalPrecautionsIndicated": null
  },
  "generalImpression": {
    "appearance": null,
    "tracksProvider": null,
    "mentalStatus": null
  },
  "orientation": {
    "person": null,
    "place": null,
    "time": null,
    "event": null,
    "orientationScore": null,
    "gcs": null
  },
  "primaryAssessment": {
    "chiefComplaint": "Difficulty breathing",
    "airway": null,
    "breathing": {
      "rate": null,
      "effort": null,
      "quality": null,
      "depth": null
    },
    "circulation": {
      "capillaryRefill": null,
      "obviousBleeding": null,
      "pulseQuality": null,
      "skin": null
    },
    "patientPriority": null
  },
  "history": {
    "opqrst": {
      "onset": null,
      "provocation": null,
      "quality": null,
      "radiation": null,
      "severity": null,
      "time": null
    },
    "sample": {
      "signsAndSymptoms": null,
      "allergies": null,
      "medications": null,
      "pastMedicalHistory": null,
      "lastOralIntake": null,
      "eventsLeadingUp": null
    }
  },
  "secondaryAssessment": {
    "observation": null,
    "palpation": null,
    "auscultation": null
  },
  "patientStates": {
    "initial": {
      "bloodPressure": null,
      "pulse": null,
      "respiratoryRate": null,
      "spo2": null,
      "oxygenDelivery": null,
      "skin": null,
      "pupils": null,
      "lungSounds": null
    }
  },
  "expectedInterventions": [],
  "stateTransitions": [],
  "reassessment": { "intervalMinutes": null, "patientClassification": null },
  "radioReport": { "requiredElements": [] },
  "evaluation": {
    "rubricVersion": 1,
    "expectedFieldImpression": "Write the teaching impression here.",
    "criticalActionIds": [],
    "checklist": []
  },
  "source": {
    "type": "educational_scenario",
    "protocolSpecific": false,
    "clinicalReviewStatus": "draft",
    "notes": "Unreviewed draft. Not a protocol."
  }
}
```

`clinicalReviewStatus` should stay `pending` or `draft` until a clinician reviews the case. The asthma scenario is `pending`.

## Realtime behavior

Convex calls `POST /v1/realtime/client_secrets` with the facilitator instructions, the six tools, semantic VAD, input transcription, and the `marin` voice. The browser posts its SDP to `POST /v1/realtime/calls` with that ephemeral key.

The data channel is `oai-events`. The browser:

- sends `response.create` once, to speak the dispatch
- appends input-audio transcription and output-audio transcript finals
- on `response.function_call_arguments.done` plus `response.done`, runs the tools and sends `function_call_output`
- sends `response.create` after tools only if the student is not currently talking and no response is already running
- treats `cancelled` or `incomplete` output, and speech that starts during playback, as interrupted
- ignores a duplicate final for the same item id, and ignores deltas that arrive after the final
- clears the remote audio element and stops microphone tracks on complete, exit, inactivity, or unmount

Text input uses `conversation.item.create` with `input_text` on the same connection.

A dropped connection mints a new secret. Convex sends a short resume note: patient state id, transport, recorded actions, and the last few transcript lines. The patient is not reset. Reconnects are capped per session.

Known limits: transcription can disagree with what the realtime model heard; a tool result is visible to the browser because the browser forwards it; interruption during a tool call is best-effort; the first audio context may be blocked until the browser allows sound.

## Changing the facilitator or the debrief

| Change                                          | Where                                                  |
| ----------------------------------------------- | ------------------------------------------------------ |
| How the instructor speaks                       | `convex/ems/prompts.ts` `buildFacilitatorInstructions` |
| Tool arguments the model is allowed to send     | `EMS_TOOLS` in the same file                           |
| Realtime model, debrief model, VAD, call length | `convex/ems/config.ts` and the Convex env vars         |
| Voice                                           | `FACILITATOR_VOICE` in `prompts.ts`                    |
| What a finding sounds like                      | `convex/ems/engine.ts`                                 |
| Debrief instructions                            | `DEBRIEF_INSTRUCTIONS` in `prompts.ts`                 |
| Debrief fields and the score                    | `convex/ems/evaluation.ts`                             |

The score is recomputed after the model returns. Completed items count as 1, partial as 0.5, missed and incorrect as 0. Not-applicable and uncertain items are left out. Category weights sum to 100: scene 8, primary 14, mental 8, priority 10, history 12, secondary 8, reasoning 10, interventions 12, transport 8, reassessment 6, radio 8, communication 6. The overall score is the weighted average of categories that have at least one scored item.

A second complete request does not schedule another evaluation while one is pending or ready. A failed evaluation can be retried from the call screen. The action claims the session so two workers do not both call the model.

## Cost

Open the completed call. The debrief shows the estimated total and the realtime, transcription, and evaluation parts, plus token counts.

Prices are USD per 1,000,000 tokens, checked against the OpenAI pricing page on 2026-12-11, in `config.ts`:

| Model                    | What is measured                                                                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `gpt-realtime-2.1-mini`  | Text and audio input, output, and cached input. Cached tokens are billed at the cached rate and are not billed again at the full rate. |
| `gpt-4o-mini-transcribe` | Token usage reported on transcription events. The published per-minute rate is not added on top.                                       |
| `gpt-4.1-mini`           | Debrief input, cached input, and output.                                                                                               |

Call duration is stored so you can see how long a simulation ran. Duration is not multiplied by a per-minute realtime price. These numbers are planning estimates, not an invoice.

Usage rows are in the `emsUsage` table, one per realtime response, transcription item, or debrief. Repeating the same provider event id does not insert another row.

The call also stays cheaper by keeping spoken replies short, batching findings into one tool call, leaving the answer key out of the realtime prompt, truncating long conversations with an 80% retention ratio, generating the debrief once, closing the peer connection on exit, stopping after 20 minutes, and pausing after 8 minutes of silence. A profile can start at most 8 sessions an hour.

## Another training feature later

Mock interviews should be a sibling, not a mode flag inside EMS.

```text
apps/callready-web/features/interviews/
packages/convex-backend/convex/interviews/
```

That feature can have its own questions, session documents, model, instructions, tools, and rubric. It should use the shared Convex auth and, if it needs a microphone, `lib/realtime/webrtc.ts`. It should not import `convex/ems/engine.ts` or the scenario files.

Shared today: Convex auth, the profile, generic layout, the WebRTC helper, and the dispatch tone. EMS prompts, tools, clinical state, and evaluation stay under `ems/`.

## V1 limits

- One authored scenario, respiratory and pediatric: difficulty breathing, asthma.
- BLS only. No ALS formulary and no county protocol engine.
- Patient changes are explicit transitions in the JSON. There is no physiology model.
- The improving asthma state is an authored assumption after oxygen plus a reassessment. It is marked `authoredAssumption`.
- Oxygen at 15 LPM by non-rebreather is the expectation written on the source practice sheet, not a universal rule.
- The facilitator is one voice for dispatch, the patient, the partner, and the hospital.
- Evaluation is an instructor-style model, checked against a fixed rubric. It can miss a vague transcript line and should mark that uncertain.
- Transcripts are text. Audio is not stored.
- Tool calls travel through the browser. Do not use this for graded exams.
- If `OPENAI_API_KEY` is missing, start call still creates a session, and the voice connection fails with a configuration message until the key is set.
