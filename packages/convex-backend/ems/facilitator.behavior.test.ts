import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vitest";
import { buildSessionInstructions } from "../convex/ems/prompts.ts";
import { validateScenario } from "../convex/ems/scenarios/validate.ts";

const enabled = process.env.EMS_BEHAVIORAL_EVAL === "1";
const apiKey = process.env.OPENAI_API_KEY?.trim();

const asthma = validateScenario(
  JSON.parse(
    readFileSync(
      new URL(
        "../convex/ems/scenarios/medical/respiratory/asthma-001.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ),
);

test.skipIf(!enabled || !apiKey)(
  "the facilitator answers from the scenario without naming the diagnosis",
  async () => {
    const instructions = buildSessionInstructions(asthma);
    const turns = [
      {
        student:
          "What do I see on scene? Is it safe, any hazards, how many patients, and what's the nature of the illness?",
        expect: [/safe/i, /one patient/i, /difficulty breathing/i],
        reject: [/airway/i, /148/],
      },
      {
        student:
          "I'll obtain an initial set of vitals, including blood pressure, pulse, respiratory rate, oxygen saturation, and skin signs.",
        expect: [/148/, /126/, /26/, /93/, /pale, cool, and moist/i],
        reject: [/96/, /let me check/i, /asthma/i],
      },
      {
        student: "Just give me the oxygen saturation.",
        expect: [/93/],
        reject: [/148/, /asthma/i],
      },
    ];
    for (const turn of turns) {
      const reply = await complete(instructions, turn.student);
      for (const pattern of turn.expect) assert.match(reply, pattern);
      for (const pattern of turn.reject) assert.doesNotMatch(reply, pattern);
    }
  },
);

async function complete(
  instructions: string,
  student: string,
): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      store: false,
      temperature: 0,
      max_output_tokens: 300,
      instructions,
      input: student,
    }),
  });
  const data = (await response.json()) as {
    output_text?: string;
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new Error(data.error?.message || "The behavioral evaluation failed.");
  }
  return data.output_text ?? "";
}
