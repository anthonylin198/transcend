import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Eyebrow from "@/components/ui/Eyebrow";
import Text from "@/components/ui/Text";
import { appFonts } from "@/constants/fonts";
import { formatCalories } from "@/utils/calorieWeek";
import { formatCompactCount } from "@/utils/groupWeek";

export type FriendTotalPerson = {
  profileId: string;
  name: string;
  workouts: number;
  steps: number;
  calories: number;
};

type Metric = "workouts" | "steps" | "calories";

const metrics: {
  key: Metric;
  label: string;
  title: string;
  tile: (value: number) => string;
}[] = [
  {
    key: "workouts",
    label: "WORKOUTS",
    title: "Workouts",
    tile: formatCalories,
  },
  {
    key: "steps",
    label: "STEPS",
    title: "Steps",
    tile: formatCompactCount,
  },
  {
    key: "calories",
    label: "CALORIES",
    title: "Calories",
    tile: formatCalories,
  },
];

function sumOf(people: FriendTotalPerson[], metric: Metric) {
  return people.reduce((sum, person) => sum + person[metric], 0);
}

function rankedPeople(people: FriendTotalPerson[], metric: Metric) {
  return [...people].sort(
    (left, right) =>
      right[metric] - left[metric] || left.name.localeCompare(right.name),
  );
}

function fillRatio(value: number, leader: number) {
  if (leader <= 0) return 0;
  return Math.min(1, value / leader);
}

function RankBar({ value, leader }: { value: number; leader: number }) {
  return (
    <View
      style={{
        height: 6,
        borderRadius: 999,
        backgroundColor: "#1C1C1C",
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${fillRatio(value, leader) * 100}%`,
          height: "100%",
          borderRadius: 999,
          backgroundColor: "#FFFFFF",
        }}
      />
    </View>
  );
}

function TotalTile({
  label,
  title,
  value,
  spoken,
  prominent,
  onPress,
}: {
  label: string;
  title: string;
  value: string;
  spoken: string;
  prominent?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${spoken}. View ranking.`}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: prominent ? undefined : 1,
        minHeight: prominent ? 92 : 72,
        borderRadius: prominent ? 18 : 14,
        borderWidth: 1,
        borderColor: "#262626",
        backgroundColor: "#0A0A0A",
        paddingHorizontal: prominent ? 16 : 12,
        paddingVertical: prominent ? 16 : 12,
        gap: prominent ? 8 : 6,
        justifyContent: "space-between",
        opacity: pressed ? 0.72 : 1,
      })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            flex: 1,
            fontFamily: appFonts.semiBold,
            fontSize: prominent ? 32 : 20,
            lineHeight: prominent ? 36 : 24,
            letterSpacing: prominent ? -0.8 : -0.5,
          }}
        >
          {value}
        </Text>
        <Ionicons
          name="chevron-forward"
          size={prominent ? 16 : 14}
          color="#525252"
        />
      </View>
      <Eyebrow>{label}</Eyebrow>
    </Pressable>
  );
}

export default function FriendTotals({
  people,
  weekLabel,
  emphasizeSteps,
}: {
  people: FriendTotalPerson[];
  weekLabel: string;
  emphasizeSteps: boolean;
}) {
  const [metric, setMetric] = useState<Metric | null>(null);
  const selected = metrics.find((item) => item.key === metric) ?? null;
  const ranked = selected ? rankedPeople(people, selected.key) : [];
  const leader = ranked[0] && selected ? ranked[0][selected.key] : 0;
  const selectedTotal = selected ? sumOf(people, selected.key) : 0;

  return (
    <>
      <View style={{ gap: 10 }}>
        <Eyebrow color="#A3A3A3">FRIEND TOTALS</Eyebrow>
        {emphasizeSteps ? (
          <View style={{ gap: 8 }}>
            <TotalTile
              label="STEPS"
              title="Steps"
              value={formatCalories(sumOf(people, "steps"))}
              spoken={formatCalories(sumOf(people, "steps"))}
              prominent
              onPress={() => setMetric("steps")}
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              {metrics
                .filter((item) => item.key !== "steps")
                .map((item) => {
                  const total = sumOf(people, item.key);
                  return (
                    <TotalTile
                      key={item.key}
                      label={item.label}
                      title={item.title}
                      value={item.tile(total)}
                      spoken={formatCalories(total)}
                      onPress={() => setMetric(item.key)}
                    />
                  );
                })}
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: "row", gap: 8 }}>
            {metrics.map((item) => {
              const total = sumOf(people, item.key);
              return (
                <TotalTile
                  key={item.key}
                  label={item.label}
                  title={item.title}
                  value={item.tile(total)}
                  spoken={formatCalories(total)}
                  onPress={() => setMetric(item.key)}
                />
              );
            })}
          </View>
        )}
      </View>

      <Modal
        visible={selected !== null}
        animationType="fade"
        transparent
        statusBarTranslucent
        onRequestClose={() => setMetric(null)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            padding: 24,
            backgroundColor: "rgba(0,0,0,0.72)",
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close ranking"
            onPress={() => setMetric(null)}
            style={StyleSheet.absoluteFill}
          />
          {selected ? (
            <View
              accessibilityViewIsModal
              style={{
                zIndex: 1,
                alignSelf: "center",
                width: "100%",
                maxWidth: 420,
                maxHeight: "80%",
                borderRadius: 20,
                borderWidth: 1,
                borderColor: "#262626",
                backgroundColor: "#111111",
                paddingTop: 20,
                paddingBottom: 8,
              }}
            >
              <View
                style={{
                  paddingHorizontal: 20,
                  gap: 6,
                  flexDirection: "row",
                  alignItems: "flex-start",
                }}
              >
                <View style={{ flex: 1, gap: 6 }}>
                  <Text type="heading-4" numberOfLines={2}>
                    {selected.title}
                  </Text>
                  <Text type="text-detail" color="#9CA3AF">
                    {weekLabel} · {formatCalories(selectedTotal)}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close ranking"
                  onPress={() => setMetric(null)}
                  hitSlop={8}
                  style={{ padding: 4 }}
                >
                  <Ionicons name="close" size={20} color="#A3A3A3" />
                </Pressable>
              </View>
              <ScrollView
                style={{ marginTop: 8, maxHeight: 360 }}
                contentContainerStyle={{
                  paddingHorizontal: 20,
                  paddingBottom: 12,
                }}
              >
                {ranked.map((person) => (
                  <View
                    key={person.profileId}
                    style={{
                      paddingVertical: 14,
                      gap: 10,
                      borderBottomWidth: 1,
                      borderBottomColor: "#1F1F1F",
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                      }}
                    >
                      <Text
                        type="text-semibold"
                        numberOfLines={1}
                        style={{ flex: 1 }}
                      >
                        {person.name}
                      </Text>
                      <Text type="text-medium" color="#D4D4D4">
                        {formatCalories(person[selected.key])}
                      </Text>
                    </View>
                    <RankBar value={person[selected.key]} leader={leader} />
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}
        </View>
      </Modal>
    </>
  );
}
