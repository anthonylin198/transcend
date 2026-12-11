export const ACTIVE_SESSION = "active";

export function sessionBelongsTo(
  session: { profileId: string } | null,
  profileId: string,
): boolean {
  return session !== null && session.profileId === profileId;
}

export function assertAcceptsClinicalActions(status: string): void {
  if (status !== ACTIVE_SESSION) {
    throw new Error("This call is no longer active");
  }
}

export function assertWithinDuration(
  startedAt: number,
  maxDurationMs: number,
  now: number,
): void {
  if (now - startedAt > maxDurationMs) {
    throw new Error("This call has reached the maximum duration");
  }
}

export type DebriefStatus = "none" | "pending" | "ready" | "failed";

export function shouldGenerateDebrief(status: DebriefStatus): boolean {
  return status === "none" || status === "failed";
}
