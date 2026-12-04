import { api } from "@transcend/convex";
import type { OptimisticLocalStore } from "convex/browser";
import type { FunctionArgs } from "convex/server";

type LiftMaxDoc = {
  _id: string;
  _creationTime: number;
  profileId: string;
  name: string;
  pounds: number;
  createdAt: number;
  updatedAt: number;
};

function nameKey(name: string) {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

function forEachLiftMaxList(
  localStore: OptimisticLocalStore,
  update: (maxes: LiftMaxDoc[]) => LiftMaxDoc[],
) {
  for (const { args: queryArgs, value } of localStore.getAllQueries(
    api.liftMaxes.listLiftMaxes.listLiftMaxes,
  )) {
    if (!value) continue;
    localStore.setQuery(
      api.liftMaxes.listLiftMaxes.listLiftMaxes,
      queryArgs,
      update(value) as typeof value,
    );
  }
}

type SetLiftMaxArgs = FunctionArgs<typeof api.liftMaxes.setLiftMax.setLiftMax>;

export function applySetLiftMaxOptimisticUpdate(
  localStore: OptimisticLocalStore,
  args: SetLiftMaxArgs,
) {
  const now = Date.now();
  const name = args.name.trim().replace(/\s+/g, " ");
  const pounds = Math.round(args.pounds * 10) / 10;
  const key = nameKey(name);
  forEachLiftMaxList(localStore, (maxes) => {
    const byId = args.liftMaxId
      ? maxes.find((max) => max._id === args.liftMaxId)
      : undefined;
    const byName = maxes.find((max) => nameKey(max.name) === key);
    const current = byId ?? byName;
    if (!current) {
      return [
        ...maxes,
        {
          _id: `optimistic-lift-max-${now}`,
          _creationTime: now,
          profileId: maxes[0]?.profileId ?? "",
          name,
          pounds,
          createdAt: now,
          updatedAt: now,
        },
      ];
    }
    return maxes.map((max) =>
      max._id === current._id ? { ...max, name, pounds, updatedAt: now } : max,
    );
  });
}

type DeleteLiftMaxArgs = FunctionArgs<
  typeof api.liftMaxes.deleteLiftMax.deleteLiftMax
>;

export function applyDeleteLiftMaxOptimisticUpdate(
  localStore: OptimisticLocalStore,
  args: DeleteLiftMaxArgs,
) {
  forEachLiftMaxList(localStore, (maxes) =>
    maxes.filter((max) => max._id !== args.liftMaxId),
  );
}
