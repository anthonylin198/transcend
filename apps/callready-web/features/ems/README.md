# EMS simulation

The design, setup, scenario guide, and cost notes are in [docs/ems-simulation.md](../../../../docs/ems-simulation.md).

This folder is the browser side of one training feature. It should not grow into a shared AI framework. A future interview feature gets its own folder and its own Convex module.

| Path                           | Edit this when                                   |
| ------------------------------ | ------------------------------------------------ |
| `components/ActiveCall.tsx`    | Call screen, completion, reconnect, and exit.    |
| `components/CallDebrief.tsx`   | How the saved evaluation is shown.               |
| `hooks/useEMSRealtime.ts`      | Microphone, WebRTC, mute, and text input.        |
| `realtime/events.ts`           | Transcript finals and interruptions.             |
| `../../lib/realtime/webrtc.ts` | Peer connection and track cleanup. Shared later. |

The facilitator prompt is `EMS_FACILITATOR_PROMPT` in `packages/convex-backend/convex/ems/prompts.ts`. The scenario fields the model sees are built by `simulationContext`. Findings and patient-state rules live in the scenario JSON. The debrief is a separate request after the call ends.
