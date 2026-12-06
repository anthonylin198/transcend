import { useMemo, useState } from "react";
import { api } from "@transcend/convex";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import PagerView from "react-native-pager-view";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import CalorieLogList from "@/components/calories/CalorieLogList";
import LogCaloriesModal from "@/components/calories/LogCaloriesModal";
import { LogOverlayHost } from "@/components/calories/LogOverlayHost";
import WeekAverageValue from "@/components/calories/WeekAverageValue";
import ShareDayModal, { type ShareDay } from "@/components/feed/ShareDayModal";
import Eyebrow from "@/components/ui/Eyebrow";
import Text from "@/components/ui/Text";
import { appFonts } from "@/constants/fonts";
import LogWorkoutModal from "@/components/workouts/LogWorkoutModal";
import WorkoutLogList from "@/components/workouts/WorkoutLogList";
import { useDaySteps } from "@/hooks/useDaySteps";
import { useSyncDailyActivity } from "@/hooks/useSyncDailyActivity";
import { useLocalToday } from "@/hooks/useLocalToday";
import { getHomeBootstrapRange } from "@/utils/homeBootstrapRange";
import {
  addDays,
  averageLoggedDays,
  formatCalories,
  formatProtein,
  formatWeekRange,
  getFitnessLogDays,
  getSundayWeek,
  macroTotal,
  toLocalDateKey,
} from "@/utils/calorieWeek";

type HomeBootstrap = FunctionReturnType<typeof api.home.bootstrap.bootstrap>;

function dayTitle(day: Date, today: Date) {
  const dayKey = toLocalDateKey(day);
  if (dayKey === toLocalDateKey(today)) return "Today";
  if (dayKey === toLocalDateKey(addDays(today, -1))) return "Yesterday";
  return new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(day);
}

function dayDateLabel(day: Date) {
  return [
    new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(day),
    new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
    }).format(day),
  ]
    .join(" · ")
    .toUpperCase();
}

function MacroStat({
  label,
  value,
}: {
  label: string;
  value: number | undefined;
}) {
  return (
    <View style={{ flex: 1 }}>
      <Text type="heading-4">
        {value === undefined ? "—" : `${formatProtein(value)}g`}
      </Text>
      <Text type="text-detail" color="#9CA3AF">
        {label}
      </Text>
    </View>
  );
}

function FitnessDayPage({
  day,
  today,
  loading,
  calorieLogs,
  workoutLogs,
  weekAverage,
  weekLabel,
  weekStartKey,
  topInset,
  displayName,
  healthSyncEnabled,
  macroTrackingEnabled,
}: {
  day: Date;
  today: Date;
  loading: boolean;
  calorieLogs: HomeBootstrap["calorieLogs"];
  workoutLogs: HomeBootstrap["workoutLogs"];
  weekAverage: {
    calories: number;
    proteinG: number;
    fatG?: number;
    carbsG?: number;
    fiberG?: number;
    pending: boolean;
  } | null;
  weekLabel: string;
  weekStartKey: string;
  topInset: number;
  displayName: string | null;
  healthSyncEnabled: boolean;
  macroTrackingEnabled: boolean;
}) {
  const router = useRouter();
  const [logOpen, setLogOpen] = useState(false);
  const [workoutOpen, setWorkoutOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const dayKey = toLocalDateKey(day);
  const title = dayTitle(day, today);
  const dayLogs = calorieLogs.filter((log) => log.date === dayKey);
  const dayWorkouts = workoutLogs.filter((log) => log.date === dayKey);
  const dayCalories = dayLogs.reduce((sum, log) => sum + log.calories, 0);
  const dayProtein = dayLogs.reduce((sum, log) => sum + log.proteinG, 0);
  const { steps, loading: stepsLoading } = useDaySteps(
    shareOpen && healthSyncEnabled ? dayKey : null,
  );
  const shareDay: ShareDay | null = shareOpen
    ? {
        name: displayName ?? "You",
        dateKey: dayKey,
        totals:
          dayLogs.length > 0
            ? { calories: dayCalories, proteinG: dayProtein }
            : null,
        workouts: dayWorkouts.map((log) => ({
          _id: log._id,
          description: log.description,
        })),
        steps: healthSyncEnabled ? steps : null,
        stepsPending: healthSyncEnabled && stepsLoading,
      }
    : null;

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: "transparent" }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: "100%",
          maxWidth: 640,
          alignSelf: "center",
          paddingTop: topInset + 28,
          paddingHorizontal: 24,
          paddingBottom: 36,
        }}
      >
        <View style={{ gap: 10 }}>
          <Eyebrow color="#737373">{dayDateLabel(day)}</Eyebrow>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <Text
              accessibilityRole="header"
              style={{
                flexShrink: 1,
                fontFamily: appFonts.semiBold,
                fontSize: 36,
                lineHeight: 42,
                letterSpacing: -1.2,
              }}
            >
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Share ${title}`}
              hitSlop={10}
              onPress={() => setShareOpen(true)}
              style={({ pressed }) => ({
                width: 36,
                height: 36,
                alignItems: "center",
                justifyContent: "center",
                opacity: pressed ? 0.55 : 1,
              })}
            >
              <Ionicons name="share-outline" size={22} color="#9CA3AF" />
            </Pressable>
          </View>
        </View>

        <View style={{ flexDirection: "row", marginTop: 32 }}>
          <View style={{ width: "46%" }}>
            <Text type="heading-2">
              {loading ? "—" : formatCalories(dayCalories)}
            </Text>
            <Text type="text-detail" color="#9CA3AF">
              Calories
            </Text>
          </View>
          <View style={{ width: "46%", alignItems: "center" }}>
            <Text type="heading-2">
              {loading ? "—" : `${formatProtein(dayProtein)}g`}
            </Text>
            <Text type="text-detail" color="#9CA3AF">
              Protein
            </Text>
          </View>
        </View>
        {macroTrackingEnabled ? (
          <View style={{ flexDirection: "row", marginTop: 20 }}>
            <MacroStat label="Fat" value={macroTotal(dayLogs, "fatG")} />
            <MacroStat label="Carbs" value={macroTotal(dayLogs, "carbsG")} />
            <MacroStat label="Fiber" value={macroTotal(dayLogs, "fiberG")} />
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Log calories for ${title}`}
          onPress={() => setLogOpen(true)}
          style={({ pressed }) => ({
            marginTop: 24,
            minHeight: 52,
            borderRadius: 10,
            backgroundColor: "#FFFFFF",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            opacity: pressed ? 0.72 : 1,
          })}
        >
          <Ionicons name="add" size={20} color="#000000" />
          <Text type="text-semibold" color="#000000">
            Log calories
          </Text>
        </Pressable>

        <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Log workout for ${title}`}
            onPress={() => setWorkoutOpen(true)}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 52,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: "#374151",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              opacity: pressed ? 0.72 : 1,
            })}
          >
            <Ionicons name="barbell-outline" size={20} color="#FFFFFF" />
            <Text type="text-semibold">Log workout</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View workout of the day"
            onPress={() =>
              router.push({
                pathname: "/(authenticated)/wod",
                params: { date: dayKey },
              })
            }
            style={({ pressed }) => ({
              minHeight: 52,
              paddingHorizontal: 14,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: "#374151",
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.72 : 1,
            })}
          >
            <Text type="text-semibold">View WOD</Text>
          </Pressable>
        </View>

        {weekAverage ? (
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Opens this week's logs"
            onPress={() =>
              router.push({
                pathname: "/(authenticated)/[weekStart]",
                params: { weekStart: weekStartKey },
              })
            }
            style={({ pressed }) => ({
              marginTop: 32,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <View style={{ flex: 1 }}>
              <Text type="text-semibold">This week&apos;s average</Text>
              <Text type="text-detail" color="#9CA3AF">
                {weekLabel}
              </Text>
            </View>
            <WeekAverageValue
              calories={weekAverage.calories}
              proteinG={weekAverage.proteinG}
              fatG={weekAverage.fatG}
              carbsG={weekAverage.carbsG}
              fiberG={weekAverage.fiberG}
              pending={weekAverage.pending}
              showMacros={macroTrackingEnabled}
            />
            <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
          </Pressable>
        ) : null}

        <Text type="text-semibold" style={{ marginTop: 32 }}>
          {title}&apos;s logs
        </Text>

        <Text
          type="text-detail"
          color="#9CA3AF"
          style={{ marginTop: 16, marginBottom: 4 }}
        >
          Calories
        </Text>
        {loading ? (
          <Text type="text-detail" color="#9CA3AF">
            Loading...
          </Text>
        ) : (
          <CalorieLogList
            logs={dayLogs}
            todayKey={toLocalDateKey(today)}
            shareName={displayName ?? "You"}
            showDateHeadings={false}
            emptyText="Nothing logged yet"
          />
        )}

        <Text
          type="text-detail"
          color="#9CA3AF"
          style={{ marginTop: 20, marginBottom: 4 }}
        >
          Workouts
        </Text>
        {loading ? (
          <Text type="text-detail" color="#9CA3AF">
            Loading...
          </Text>
        ) : (
          <WorkoutLogList
            logs={dayWorkouts}
            todayKey={toLocalDateKey(today)}
            shareName={displayName ?? "You"}
            showDateHeadings={false}
            emptyText="Nothing logged yet"
          />
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous weeks"
          onPress={() => router.push("/(authenticated)/previous-weeks")}
          style={({ pressed }) => ({
            marginTop: 28,
            minHeight: 52,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            borderTopWidth: 1,
            borderTopColor: "#1F2937",
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Text type="text-medium" color="#9CA3AF">
            Previous weeks
          </Text>
          <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
        </Pressable>

        <LogCaloriesModal
          visible={logOpen}
          date={dayKey}
          onClose={() => setLogOpen(false)}
        />
        <LogWorkoutModal
          visible={workoutOpen}
          date={dayKey}
          onClose={() => setWorkoutOpen(false)}
        />
      </ScrollView>
      <ShareDayModal day={shareDay} onClose={() => setShareOpen(false)} />
    </>
  );
}

export default function CalorieCounterScreen() {
  const insets = useSafeAreaInsets();
  const today = useLocalToday();
  const todayKey = toLocalDateKey(today);
  const days = useMemo(() => getFitnessLogDays(today), [today]);
  const initialPage = Math.max(
    0,
    days.findIndex((day) => toLocalDateKey(day) === todayKey),
  );
  const week = getSundayWeek(today);
  const bootstrapRange = useMemo(() => getHomeBootstrapRange(today), [today]);
  const homeBootstrap = useQuery(api.home.bootstrap.bootstrap, bootstrapRange);
  const healthSyncEnabled = homeBootstrap?.profile?.healthSyncEnabled ?? false;
  const macroTrackingEnabled =
    homeBootstrap?.profile?.macroTrackingEnabled ?? false;
  const savedActivity = useQuery(
    api.dailyActivity.listMyDailyActivity.listMyDailyActivity,
    healthSyncEnabled
      ? { startDate: week.startKey, endDate: week.endKey }
      : "skip",
  );
  useSyncDailyActivity(
    healthSyncEnabled,
    week.startKey,
    week.endKey,
    healthSyncEnabled ? savedActivity : [],
  );
  const loading = homeBootstrap === undefined || homeBootstrap.profile === null;
  const calorieLogs = useMemo(
    () => homeBootstrap?.calorieLogs ?? [],
    [homeBootstrap?.calorieLogs],
  );
  const workoutLogs = homeBootstrap?.workoutLogs ?? [];
  const weekLogs = useMemo(
    () =>
      calorieLogs.filter(
        (log) => log.date >= week.startKey && log.date <= week.endKey,
      ),
    [calorieLogs, week.endKey, week.startKey],
  );
  const throughYesterday = toLocalDateKey(addDays(today, -1));
  const weekAverage = loading
    ? null
    : averageLoggedDays(weekLogs, week.startKey, throughYesterday, todayKey);

  return (
    <LogOverlayHost>
      <View style={{ flex: 1, backgroundColor: "black" }}>
        <PagerView key={todayKey} style={{ flex: 1 }} initialPage={initialPage}>
          {days.map((day) => (
            <View
              key={toLocalDateKey(day)}
              collapsable={false}
              style={{ flex: 1 }}
            >
              <FitnessDayPage
                day={day}
                today={today}
                loading={loading}
                calorieLogs={calorieLogs}
                workoutLogs={workoutLogs}
                weekAverage={weekAverage}
                weekLabel={formatWeekRange(week.start, week.end)}
                weekStartKey={week.startKey}
                topInset={insets.top}
                displayName={homeBootstrap?.profile?.displayName ?? null}
                healthSyncEnabled={healthSyncEnabled}
                macroTrackingEnabled={macroTrackingEnabled}
              />
            </View>
          ))}
        </PagerView>
      </View>
    </LogOverlayHost>
  );
}
