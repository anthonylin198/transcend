/** Shared helpers for direct OpenAI API calls from Convex actions. */

export async function safetyIdentifier(profileId: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`callready:${profileId}`),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}

/** Reads the text output of a Responses API result. */
export function responseText(data: unknown): string {
  if (typeof data !== "object" || data === null) {
    throw new Error("The response was empty.");
  }
  const record = data as Record<string, unknown>;
  if (typeof record.output_text === "string" && record.output_text.trim()) {
    return record.output_text;
  }
  const chunks: string[] = [];
  if (Array.isArray(record.output)) {
    for (const item of record.output) {
      if (typeof item !== "object" || item === null) continue;
      const content = (item as { content?: unknown }).content;
      if (!Array.isArray(content)) continue;
      for (const part of content) {
        if (
          typeof part === "object" &&
          part !== null &&
          typeof (part as { text?: unknown }).text === "string"
        ) {
          chunks.push((part as { text: string }).text);
        }
      }
    }
  }
  if (chunks.length === 0) {
    throw new Error("The response did not include any text.");
  }
  return chunks.join("");
}
