import { api } from "@transcend/convex";
import { useQuery } from "convex/react";

export function useMacroTrackingEnabled() {
  const settings = useQuery(api.profile.viewerSettings);
  return settings?.macroTrackingEnabled ?? false;
}
