import { api } from "@transcend/convex";
import type { OptimisticLocalStore } from "convex/browser";

export function applyMacroTrackingOptimisticUpdate(
  localStore: OptimisticLocalStore,
  args: { enabled: boolean },
) {
  for (const { args: queryArgs, value } of localStore.getAllQueries(
    api.profile.viewerSettings,
  )) {
    if (!value) continue;
    localStore.setQuery(api.profile.viewerSettings, queryArgs, {
      ...value,
      macroTrackingEnabled: args.enabled,
    });
  }

  for (const { args: queryArgs, value } of localStore.getAllQueries(
    api.home.bootstrap.bootstrap,
  )) {
    if (!value?.profile) continue;
    localStore.setQuery(api.home.bootstrap.bootstrap, queryArgs, {
      ...value,
      profile: { ...value.profile, macroTrackingEnabled: args.enabled },
    });
  }

  for (const { args: queryArgs, value } of localStore.getAllQueries(
    api.friends.listFriends.listFriends,
  )) {
    if (!value) continue;
    localStore.setQuery(api.friends.listFriends.listFriends, queryArgs, {
      ...value,
      me: { ...value.me, macroTrackingEnabled: args.enabled },
    });
  }
}
