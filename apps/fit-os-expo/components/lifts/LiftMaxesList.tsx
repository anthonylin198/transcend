import { useMemo, useState } from "react";
import { api } from "@transcend/convex";
import { useQuery } from "convex/react";
import { Pressable, View } from "react-native";
import CaloriePage from "@/components/calories/CaloriePage";
import LiftMaxModal, {
  type LiftMaxTarget,
} from "@/components/lifts/LiftMaxModal";
import Text from "@/components/ui/Text";
import { formatWeight } from "@/utils/weight";

const STANDARD_LIFTS = [
  "Back Squat",
  "Front Squat",
  "Bench Press",
  "Deadlift",
  "Power Clean",
  "Snatch",
  "Push Press",
  "Push Jerk",
  "Overhead Squat",
  "Clean and Jerk",
];

type SavedMax = {
  _id: string;
  name: string;
  pounds: number;
};

function liftKey(name: string) {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

type LiftMaxesListProps = {
  onBack: () => void;
};

export default function LiftMaxesList({ onBack }: LiftMaxesListProps) {
  const liftMaxes = useQuery(api.liftMaxes.listLiftMaxes.listLiftMaxes);
  const [editing, setEditing] = useState<LiftMaxTarget | null>(null);

  const rows = useMemo(() => {
    const saved = liftMaxes ?? [];
    const standardByKey = new Map(
      STANDARD_LIFTS.map((name) => [liftKey(name), name]),
    );
    const entered = saved
      .map((max) => ({
        name: standardByKey.get(liftKey(max.name)) ?? max.name,
        saved: max,
      }))
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
    const enteredKeys = new Set(entered.map((row) => liftKey(row.name)));
    const rest = STANDARD_LIFTS.filter(
      (name) => !enteredKeys.has(liftKey(name)),
    ).map((name) => ({ name, saved: null as SavedMax | null }));
    return [...entered, ...rest];
  }, [liftMaxes]);

  return (
    <CaloriePage title="1-rep maxes" onBack={onBack}>
      <View>
        {rows.map((row) => {
          const summary = row.saved ? formatWeight(row.saved.pounds) : null;
          return (
            <Pressable
              key={row.name}
              accessibilityRole="button"
              accessibilityLabel={
                summary ? `Edit ${row.name}, ${summary}` : `Add ${row.name}`
              }
              disabled={liftMaxes === undefined}
              onPress={() =>
                setEditing({
                  name: row.name,
                  saved: row.saved
                    ? { _id: row.saved._id, pounds: row.saved.pounds }
                    : null,
                })
              }
              style={({ pressed }) => ({
                minHeight: 52,
                borderTopWidth: 1,
                borderTopColor: "#1F2937",
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingVertical: 12,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text type="text-semibold" style={{ flex: 1 }}>
                {row.name}
              </Text>
              <Text type="text-medium" color={summary ? "#F9FAFB" : "#6B7280"}>
                {summary ?? "—"}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <LiftMaxModal lift={editing} onClose={() => setEditing(null)} />
    </CaloriePage>
  );
}
