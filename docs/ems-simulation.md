# EMS call simulation

CallReady's first training experience is a hands-free BLS medical assessment. The student talks. A realtime voice model plays the instructor, the patient, and dispatch. Convex decides what the patient is actually doing.

This is simulated training. It is not medical direction, a protocol, or an NREMT score.

## Architecture

Four pieces stay separate:

| Piece                | Responsibility                                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------------- |
| Scenario JSON        | Authored patient, findings, vitals, interventions, transitions, and the evaluation checklist.               |
| Simulation context   | The same scenario with the diagnosis title and the grading fields removed.                                  |
| Realtime facilitator | One voice. It hears the student and answers from the scenario already in its instructions.                  |
| Debrief evaluator    | A separate text model reads the finished transcript and the full scenario, then writes a structured review. |

```mermaid
flowchart LR
  Browser["Browser<br/>mic, WebRTC, transcript UI"]
  Realtime["OpenAI Realtime<br/>gpt-realtime-2.1-mini"]
  Convex["Convex<br/>auth, transcript, debrief"]
  Scenario["Scenario JSON<br/>server only"]

  Browser -->|"WebRTC audio + events"| Realtime
  Browser -->|"authenticated functions"| Convex
  Convex --> Scenario
  Convex -->|"facilitator prompt plus scenario context, once"| Realtime
```

The browser never receives the scenario file. During a call it receives the dispatch complaint, location, and a demographic line such as "17-year-old male". The internal title, including the suspected diagnosis, is returned only after the call is completed. The Realtime model does receive the clinical scenario, because that is what it answers from. The session instructions leave out the title, the scenario id, the checklist, the expected field impression, and the radio-report grading list.

There is no tool call between a student question and the answer. Convex stores the transcript and, after the student ends the call, runs the debrief. A student can still inspect network traffic, including the transcript. That is acceptable for self-directed practice. It is not appropriate for a high-stakes exam. V1 does not keep a Convex action attached to a live socket.

Convex Agent and the Convex AI Gateway are not used. The live call needs the Realtime API's native speech-to-speech path, and the debrief is one structured text request. Adding an agent component, extra tables, or a gateway would not make that smaller. The OpenAI key stays in the Convex deployment environment.

The voice path is direct WebRTC, not the OpenAI Agents SDK. The SDK hides the event stream this feature has to handle: interruptions and transcript finals.

## Call lifecycle

```mermaid
sequenceDiagram
  participant Student
  participant Browser
  participant Convex
  participant Realtime
  Student->>Browser: Start call
  Browser->>Convex: create session for the selected call
  Convex-->>Browser: session id and public dispatch
  Browser->>Convex: mint ephemeral client secret
  Convex->>Realtime: POST /v1/realtime/client_secrets
  Browser->>Realtime: WebRTC offer to /v1/realtime/calls
  Realtime-->>Student: dispatch, then listens
  Student->>Realtime: speaks an assessment
  Realtime-->>Student: answers from the scenario in its instructions
  Browser->>Convex: append final transcript lines and token usage
  Student->>Browser: Complete call
  Browser->>Convex: close, flush transcript, complete session
  Convex->>Convex: one debrief action
  Convex-->>Student: saved evaluation
```

1. The setup screen lists every registered call by its public dispatch (chief complaint, location, and patient) and sends the chosen call's key. The key is a hash of the scenario id, because ids such as `pulmonary-embolism-001` name the diagnosis.
2. Convex starts that scenario. A second click within 15 seconds returns the same active session instead of opening another billable call. `start` still accepts category ids for a random pick, but the setup screen no longer uses them.
3. The browser opens `/calls/{sessionId}` and asks Convex for a short-lived Realtime client secret. The permanent API key never goes to the browser.
4. The browser captures the microphone, plays a short two-tone dispatch sound, and asks the model to speak the dispatch once.
5. Semantic voice activity detection with low eagerness lets the student pause, list several ideas, and correct a sentence without being cut off. Speaking while the model is talking interrupts playback.
6. The facilitator answers from the scenario context minted into the session. Nothing is fetched per turn. The model tracks the current patient state in the conversation.
7. Final transcript lines are stored as separate documents. Partial deltas stay in the browser until a final event arrives.
8. Complete call closes the peer connection, stops the microphone, waits up to about a second for a last transcript, and schedules one debrief.
9. Leaving the page abandons the session and releases the microphone. Refreshing or reconnecting keeps the same patient state and recent transcript. It does not rewind the patient to the initial vitals.

No matching scenario shows an empty state on the setup screen. There is no live checklist during the call. The checklist is part of the debrief.

## Repository map

Frontend, in `apps/callready-web`:

| Path                                             | Role                                              |
| ------------------------------------------------ | ------------------------------------------------- |
| `app/(authenticated)/calls/page.tsx`             | Call setup.                                       |
| `app/(authenticated)/calls/[sessionId]/page.tsx` | Active call or saved debrief.                     |
| `components/calls/CallSetup.tsx`                 | Call list and Start button.                       |
| `features/ems/components/ActiveCall.tsx`         | Call screen and completion.                       |
| `features/ems/components/CallDebrief.tsx`        | Evaluation layout.                                |
| `features/ems/hooks/useEMSRealtime.ts`           | WebRTC lifecycle, mute, and text input.           |
| `features/ems/realtime/events.ts`                | Transcript finals, duplicates, and interruptions. |
| `lib/realtime/webrtc.ts`                         | Peer connection and microphone cleanup.           |
| `lib/realtime/audio.ts`                          | Dispatch tone.                                    |

Backend, in `packages/convex-backend/convex/ems`:

| Path                   | Role                                                                |
| ---------------------- | ------------------------------------------------------------------- |
| `scenarios/`           | JSON files, validation, and the registry.                           |
| `simulationContext.ts` | Clinical projection of a scenario. Strips the grading fields.       |
| `prompts.ts`           | Versioned facilitator prompt, session instructions, debrief prompt. |
| `assessmentGuides.ts`  | Medical and trauma additions to both prompts.                       |
| `config.ts`            | Model names, VAD, limits, and price estimates.                      |
| `evaluation.ts`        | Debrief schema, validation, and scoring rubric.                     |
| `sessions.ts`          | Start, complete, abandon, retry, history.                           |
| `transcripts.ts`       | Final transcript rows, with session and prompt metadata.            |
| `realtime.ts`          | Mints the ephemeral client secret. No tools.                        |
| `debriefAction.ts`     | One text-model evaluation after the call.                           |
| `usage.ts`             | Token totals and estimated cost.                                    |

Tests live in `packages/convex-backend/ems/simulation.test.ts` and `apps/callready-web/features/ems/realtime/events.test.ts`. They do not call OpenAI. `packages/convex-backend/ems/facilitator.eval.ts` is a separate check against the live text model. It stays skipped unless you set `EMS_BEHAVIORAL_EVAL=1` and `OPENAI_API_KEY`.

```sh
EMS_BEHAVIORAL_EVAL=1 pnpm exec vitest run packages/convex-backend/ems/facilitator.behavior.test.ts
```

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
npx convex env set EMS_CHAT_MODEL gpt-6.1-terra
npx convex env set EMS_CHAT_REASONING_EFFORT low
```

Only `OPENAI_API_KEY` is required. The model variables have those defaults. `gpt-4.1-mini` is the debrief default because it is an inexpensive text model with structured output. `gpt-5-mini` is shut down and is not used.

`NEXT_PUBLIC_CONVEX_URL` in `apps/callready-web/.env` points the browser at Convex. Do not put the OpenAI key there.

```sh
pnpm test:ems
```

That runs the engine tests and the realtime event tests. There is no microphone and no paid API call in that suite.

To try the voice path, sign in, open EMS Calls, pick a call, and press Start call. Allow the microphone. The dispatch should play without another click. Speak in full sentences, pause briefly, interrupt the instructor, ask for several findings at once, obtain vitals, apply oxygen, reassess, give a radio report, and press Complete call.

Run one strong assessment and one intentionally incomplete assessment. The debrief should treat them differently. Confirm mute, unmute, and the text field, which sends a line into the same Realtime conversation.

## Adding a scenario

Adding a respiratory case should mean a new JSON file and one import. Do not add scenario-specific branches to the facilitator prompt.

1. Copy the shape of `convex/ems/scenarios/medical/respiratory/asthma-001.json` into a new file under `scenarios/medical/` or `scenarios/trauma/`.
2. Set a new `id`, `version`, `categories`, and public `dispatch`. The dispatch message must not contain the diagnosis or the internal `title`.
3. Fill patient, scene, impression, orientation, primary assessment, OPQRST, SAMPLE, and secondary assessment. Use `null` when a finding was not authored. An empty list means "none", such as no environmental hazards. `null` means "not specified", and the engine will say so instead of calling it normal.
   Set `patient.name` to `null` when nobody will give a name, such as an unresponsive patient. Set `history.informant` (for example `"The patient's wife"`) when someone else answers the history; the facilitator reports those answers as theirs. An orientation answer of `"No response"` is spoken as the patient not responding.
4. Put every vital set in `patientStates`. An optional `notes` string carries details the fixed fields cannot, such as a weak, thready pulse or a ventilated breathing rate. `initialStateId` defaults to `"initial"` and must exist. Do not add a deterioration state unless you mean the student to be able to reach it.
5. List interventions the evaluation should recognize. `aliases` are the words the model may use (`oxygen`, `nrb`, `als`). `sourceParameters` are the scenario's expectation, such as 15 LPM by non-rebreather. They are not a universal protocol.
6. Add `stateTransitions` only for changes you authored. `authoredAssumption: true` means the change is a simulation choice, not a clinical law. V1 applies transitions whose `trigger` is `"reassessment"` and whose `requiredActions` were performed or delegated. Discussing a treatment does not count. Asking for vitals again does not count.
7. `scene.additionalResourcesExpected` is an educational expectation. The facilitator will not announce it. Put visible scene facts in the other scene fields.
8. Add `evaluation.checklist` items and `criticalActionIds`. Critical ids must be intervention ids.
9. Import the file from `scenarios/registry.ts` and pass it through `validateScenario`.
10. Run `pnpm --filter @transcend/convex test`.

Registered scenarios appear on the setup screen automatically, grouped under Medical or Trauma by `assessmentType`. Trauma scenarios can put rapid trauma findings in `secondaryAssessment.regions` (head, neck, chest, abdomen, pelvis, lowerExtremities, upperExtremities, back); see `scenarios/trauma/fall/neurogenic-shock-001.json`. Category ids should still match `apps/callready-web/lib/callTypes.ts`.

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

Convex calls `POST /v1/realtime/client_secrets` before the browser speaks to the model. The session is created with `tool_choice: "none"`, semantic VAD, input transcription, the `marin` voice, and instructions built once:

```ts
[
  EMS_FACILITATOR_PROMPT,
  "# Scenario Data",
  JSON.stringify(simulationContext),
].join("\n\n");
```

`EMS_FACILITATOR_PROMPT` is versioned with `FACILITATOR_PROMPT_VERSION`. New sessions store that version. The scenario JSON is not injected again on later turns. The browser posts its SDP to `POST /v1/realtime/calls` with the ephemeral key, and only then sends `response.create` to speak the dispatch.

The data channel is `oai-events`. The browser:

- sends `response.create` once, to speak the dispatch
- appends input-audio transcription and output-audio transcript finals
- treats `cancelled` or `incomplete` output, and speech that starts during playback, as interrupted
- ignores a duplicate final for the same item id, and ignores deltas that arrive after the final
- ignores function-call events, because this session has no tools
- clears the remote audio element and stops microphone tracks on complete, exit, inactivity, or unmount

Text input uses `conversation.item.create` with `input_text` on the same connection.

A dropped connection mints a new secret. The new secret contains the same facilitator prompt and scenario. Convex also sends a short resume note with the last few transcript lines so the model does not repeat the dispatch or reset the patient. Reconnects are capped per session.

Each saved transcript line is tied to the session. The session holds the scenario id, scenario version, status, and facilitator prompt version, and the transcript query returns those with every line.

Known limits: transcription can disagree with what the realtime model heard; the first audio context may be blocked until the browser allows sound.

## Chat calls

The calls page has a Voice / Chat switch. A chat call uses the same scenario, facilitator prompt, transcript table, and debrief as a voice call. Only the transport changes.

- `sessions.start` stores `mode: "chat"` and saves the dispatch as the first transcript line, so no model call is needed to open the call.
- Each student message goes to the `ems.chat.send` action. `chatData.begin` saves the message and locks the session for one reply. The action sends the instructions plus the whole transcript to the Responses API with `store: false`, and `chatData.finish` saves the reply and its usage.
- The instructions are `buildSessionInstructions(scenario, "chat")`: the shared prompt plus `CHAT_MODE_PROMPT` (typed, plain text, dispatch already shown).
- `prompt_cache_key` is the session, so every turn after the first reads the instructions from cache.
- If a reply fails, the student message stays saved and the call screen offers "Try the reply again", which calls `send` without content.
- A chat session cannot mint a realtime secret.

The default model is `gpt-6.1-terra` at `low` reasoning effort. It follows the no-coaching and hidden-diagnosis rules much better than `gpt-6-luna`, and with caching a turn costs well under a tenth of a cent. A full chat call is a few cents, compared with dollars of realtime audio.

## Patient state

The patient starts in `initialStateId`. The facilitator is told to move to another `patientStates` entry only when a `stateTransitions` rule is satisfied: the trigger has happened, every required intervention was actually performed or delegated, and any `sourceParameters` on that intervention were spoken. Asking for vital signs again does not change the state. Considering a treatment does not count as doing it.

That tracking lives in the conversation. There is no server-side state machine on the live call. The model can forget a transition or apply one too early. The debrief judges the transcript, not a hidden state log.

Bring back a deterministic state machine, or a small set of tools, when practice shows the model invents vitals, skips a required parameter, or improves the patient just because vitals were requested again. Until then, a tool call costs a round trip and makes the conversation feel like software.

## Changing the facilitator or the debrief

| Change                                          | Where                                               |
| ----------------------------------------------- | --------------------------------------------------- |
| How the instructor behaves (all calls)          | `EMS_FACILITATOR_PROMPT` in `convex/ems/prompts.ts` |
| Medical-only or trauma-only behavior            | `FACILITATOR_GUIDES` in `assessmentGuides.ts`       |
| Medical-only or trauma-only grading             | `DEBRIEF_GUIDES` in `assessmentGuides.ts`           |
| Which scenario fields the model sees            | `simulationContext` in `simulationContext.ts`       |
| Realtime model, debrief model, VAD, call length | `convex/ems/config.ts` and the Convex env vars      |
| Voice                                           | `FACILITATOR_VOICE` in `prompts.ts`                 |
| What the patient is doing                       | The scenario JSON                                   |
| Debrief instructions                            | `DEBRIEF_INSTRUCTIONS` in `prompts.ts`              |
| Debrief fields and the score                    | `convex/ems/evaluation.ts`                          |

Each prompt is the shared text plus one guide picked by the scenario's `assessmentType`, so a medical call never sees trauma rules and the reverse. The guides follow the Moreno Valley College EMS-50 Medical and Trauma Assessment skills sheets (rev. 1/6/2025).

Bump `FACILITATOR_PROMPT_VERSION` when the prompt behavior changes. Existing sessions keep the version they started with.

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
| `gpt-6.1-terra`          | Chat call input, cached input, and output, one row per reply.                                                                          |

Call duration is stored so you can see how long a simulation ran. Duration is not multiplied by a per-minute realtime price. These numbers are planning estimates, not an invoice.

Usage rows are in the `emsUsage` table, one per realtime response, transcription item, or debrief. Repeating the same provider event id does not insert another row.

The call stays cheaper by answering from the scenario already in the session, keeping spoken replies short, leaving the checklist out of the realtime prompt, truncating long conversations with an 80% retention ratio, generating the debrief once, closing the peer connection on exit, stopping after 20 minutes, and pausing after 8 minutes of silence. A profile can start at most 8 sessions an hour. Putting the scenario in the instructions uses more input tokens than a short prompt, and it removes the latency of a tool round trip on every question.

## Another training feature later

Mock interviews should be a sibling, not a mode flag inside EMS.

```text
apps/callready-web/features/interviews/
packages/convex-backend/convex/interviews/
```

That feature can have its own prompt, data, conversation rules, and evaluation. It should use the shared Convex auth and, if it needs a microphone, `lib/realtime/webrtc.ts`. It should not import the EMS scenario files or the facilitator prompt.

Shared today: Convex auth, the profile, generic layout, the WebRTC helper, and the dispatch tone. EMS prompts, scenarios, and evaluation stay under `ems/`.

## V1 limits

- One authored scenario, respiratory and pediatric: difficulty breathing, asthma.
- BLS only. No ALS formulary and no county protocol engine.
- Patient changes are explicit transitions in the JSON. The model applies them from memory. There is no physiology model and no server-side state machine during the call.
- The improving state is an authored assumption after the required treatment plus a reassessment. It is marked `authoredAssumption`. The debrief must not present that as a medical fact.
- Oxygen at 15 LPM by non-rebreather is the expectation written on the source practice sheet, not a universal rule. The prompt counts it toward a transition only when the student states those parameters.
- The facilitator is one voice. It reads the dispatch, then stays the instructor and reports what the patient says in the third person ("He says his name is Sam").
- The model can still leak a diagnosis it infers, volunteer a finding, or forget whether oxygen was actually applied. The prompt forbids that. It is not enforced by code.
- Evaluation is an instructor-style model, checked against a fixed rubric. It can miss a vague transcript line and should mark that uncertain.
- Transcripts are text. Audio is not stored.
- Do not use this for graded exams.
- If `OPENAI_API_KEY` is missing, start call still creates a session, and the voice connection fails with a configuration message until the key is set.
