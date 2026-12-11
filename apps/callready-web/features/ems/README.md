# EMS simulation

The full design, setup, scenario guide, and cost notes are in [docs/ems-simulation.md](../../../../docs/ems-simulation.md).

This folder is the browser side of one training feature. It should not grow into a shared AI framework. A future interview feature gets its own folder and its own Convex module.

| Path                           | Edit this when                                                       |
| ------------------------------ | -------------------------------------------------------------------- |
| `components/ActiveCall.tsx`    | Call screen, completion, reconnect, and exit.                        |
| `components/CallDebrief.tsx`   | How the saved evaluation is shown.                                   |
| `hooks/useEMSRealtime.ts`      | Microphone, WebRTC, mute, text input, tool relay.                    |
| `realtime/events.ts`           | Transcript finals, interruptions, and tool-call ordering.            |
| `../../lib/realtime/webrtc.ts` | Peer connection and track cleanup. Shared with later voice features. |

Clinical behavior is not here. Findings, vitals, and transitions are in `packages/convex-backend/convex/ems/engine.ts`. The facilitator prompt and tool list are in `convex/ems/prompts.ts`. Model names and prices are in `convex/ems/config.ts`.

Scenario JSON stays on the server. The call screen is only given the dispatch complaint, location, and demographic line until the call is completed.
