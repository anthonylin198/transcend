import { useMemo } from "react";
import { api } from "@transcend/convex";
import { useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import { useMacroTrackingEnabled } from "@/hooks/useMacroTrackingEnabled";
import { useLocalToday } from "@/hooks/useLocalToday";
import {
  addDays,
  formatCalories,
  formatProtein,
  formatTrackedMacros,
  formatWeekRange,
  getSundayWeek,
  groupLogsByWeek,
  parseLocalDateKey,
  toLocalDateKey,
} from "@/utils/calorieWeek";
import { formatWeight } from "@/utils/weight";

const HISTORY_START = "1970-01-01";

export default function PreviousWeeksScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const trackMacros = useMacroTrackingEnabled();
  const today = useLocalToday();
  const currentWeek = getSundayWeek(today);
  const endDate = toLocalDateKey(addDays(currentWeek.start, -1));
  const queryRange = useMemo(
    () => ({ startDate: HISTORY_START, endDate }),
    [endDate],
  );
  const logs = useQuery(
    api.calorieLogs.listCalorieLogs.listCalorieLogs,
    queryRange,
  );
  const weightData = useQuery(api.weightLogs.listWeightLogs.listWeightLogs);
  const weightByWeek = useMemo(() => {
    const byWeek = new Map<string, number>();
    for (const weight of weightData?.weights ?? []) {
      byWeek.set(weight.weekStart, weight.pounds);
    }
    return byWeek;
  }, [weightData]);
  const weeks = logs ? groupLogsByWeek(logs) : [];

  return (
    <View style={{ flex: 1, backgroundColor: "black" }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + 8,
          paddingHorizontal: 20,
          paddingBottom: insets.bottom + 28,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: 640 }}>
          <View
            style={{
              minHeight: 56,
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() => router.back()}
              hitSlop={8}
              style={{ padding: 6, marginLeft: -6 }}
            >
              <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
            </Pressable>
            <Text type="heading-4" accessibilityRole="header">
              Previous weeks
            </Text>
          </View>

          {logs === undefined || weightData === undefined ? (
            <Text type="text-detail" color="#9CA3AF" style={{ marginTop: 8 }}>
              Loading...
            </Text>
          ) : weeks.length === 0 ? (
            <Text type="text-detail" color="#6B7280" style={{ marginTop: 8 }}>
              No previous weeks
            </Text>
          ) : (
            <View style={{ marginTop: 8 }}>
              {weeks.map((week) => {
                const rangeLabel = formatWeekRange(
                  parseLocalDateKey(week.startKey),
                  parseLocalDateKey(week.endKey),
                );
                const pounds = weightByWeek.get(week.startKey);
                const macroLine = trackMacros
                  ? formatTrackedMacros(week.average)
                  : "";
                const summary = macroLine
                  ? `${formatCalories(week.average.calories)} cal · ${formatProtein(week.average.proteinG)}g protein · ${macroLine}`
                  : `${formatCalories(week.average.calories)} cal · ${formatProtein(week.average.proteinG)}g protein`;
                return (
                  <Pressable
                    key={week.startKey}
                    accessibilityRole="button"
                    accessibilityLabel={
                      pounds === undefined
                        ? `${rangeLabel}, ${summary}`
                        : `${rangeLabel}, ${summary}, ${formatWeight(pounds)}`
                    }
                    onPress={() =>
                      router.push({
                        pathname: "/(authenticated)/[weekStart]",
                        params: { weekStart: week.startKey },
                      })
                    }
                    style={({ pressed }) => ({
                      minHeight: 64,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      borderTopWidth: 1,
                      borderTopColor: "#1F2937",
                      opacity: pressed ? 0.7 : 1,
                    })}
                  >
                    <View style={{ flex: 1 }}>
                      <Text type="text-semibold">{rangeLabel}</Text>
                      <Text type="text-detail" color="#9CA3AF">
                        {pounds === undefined
                          ? summary
                          : `${summary} · ${formatWeight(pounds)}`}
                      </Text>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color="#9CA3AF"
                    />
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
