import { useState } from "react";
import type { ReactNode } from "react";
import { api } from "@transcend/convex";
import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import Sortable from "react-native-sortables";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import CalorieAppHeader from "@/components/calories/CalorieAppHeader";
import { applyMacroTrackingOptimisticUpdate } from "@/components/calories/macroTrackingOptimistic";
import { requestStepCountAccess } from "@/components/health/appleHealth";
import Text from "@/components/ui/Text";
import { appFonts } from "@/constants/fonts";

type FriendsData = NonNullable<
  FunctionReturnType<typeof api.friends.listFriends.listFriends>
>;
type FriendEntry = FriendsData["friends"][number];

const inputStyle = {
  flex: 1,
  color: "#F9FAFB",
  borderBottomWidth: 1,
  borderBottomColor: "#374151",
  fontFamily: appFonts.regular,
  fontSize: 16,
  lineHeight: 22,
  paddingVertical: 8,
} as const;

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function nameOf(entry: { displayName: string | null }) {
  return entry.displayName ?? "Unnamed";
}

function SmallButton({
  label,
  onPress,
  disabled,
  primary,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        minHeight: 36,
        paddingHorizontal: 14,
        borderRadius: 8,
        borderWidth: primary ? 0 : 1,
        borderColor: "#374151",
        backgroundColor: primary ? "#F3F4F6" : "transparent",
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.5 : pressed ? 0.72 : 1,
      })}
    >
      <Text type="text-semibold" color={primary ? "#111827" : "#FFFFFF"}>
        {label}
      </Text>
    </Pressable>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Text type="text-semibold" style={{ marginTop: 32, marginBottom: 8 }}>
      {children}
    </Text>
  );
}

function DisplayNameEditor({
  initialName,
  onDone,
}: {
  initialName: string;
  onDone?: () => void;
}) {
  const setDisplayName = useMutation(api.profile.setDisplayName);
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSave = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await setDisplayName({ displayName: name });
      onDone?.();
    } catch (saveError) {
      setError(errorMessage(saveError, "Could not save name"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={40}
          placeholder="Display name"
          placeholderTextColor="#6B7280"
          accessibilityLabel="Display name"
          autoCapitalize="words"
          editable={!saving}
          onSubmitEditing={() => void onSave()}
          style={inputStyle}
        />
        <SmallButton
          label={saving ? "Saving..." : "Save"}
          onPress={() => void onSave()}
          disabled={saving}
          primary
        />
      </View>
      {error ? (
        <Text type="text-detail" color="#F87171">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function MacroTrackingSection({ enabled }: { enabled: boolean }) {
  const setMacroTrackingEnabled = useMutation(
    api.profile.setMacroTrackingEnabled,
  ).withOptimisticUpdate((localStore, args) => {
    applyMacroTrackingOptimisticUpdate(localStore, args);
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onChange = async (next: boolean) => {
    if (saving || next === enabled) return;
    setSaving(true);
    setError(null);
    try {
      await setMacroTrackingEnabled({ enabled: next });
    } catch (toggleError) {
      setError(errorMessage(toggleError, "Could not update nutrition"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <SectionTitle>Nutrition</SectionTitle>
      <Text type="text-detail" color="#9CA3AF">
        Fat, carbohydrates, and fiber stay optional on each entry.
      </Text>
      <View
        style={{
          marginTop: 12,
          minHeight: 52,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        }}
      >
        <Text type="text-medium" style={{ flex: 1 }}>
          Track fat, carbs, and fiber
        </Text>
        <Switch
          accessibilityLabel="Track fat, carbohydrates, and fiber"
          value={enabled}
          onValueChange={(next) => void onChange(next)}
          disabled={saving}
          trackColor={{ false: "#374151", true: "#F9FAFB" }}
          thumbColor={enabled ? "#111827" : "#F9FAFB"}
        />
      </View>
      {error ? (
        <Text type="text-detail" color="#F87171">
          {error}
        </Text>
      ) : null}
    </>
  );
}

function AppleHealthSection({ enabled }: { enabled: boolean }) {
  const setHealthSyncEnabled = useMutation(api.profile.setHealthSyncEnabled);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onToggle = async () => {
    if (syncing) return;
    if (Platform.OS !== "ios") {
      const message = "Apple Health is only available on iOS.";
      setError(message);
      Alert.alert("Apple Health", message);
      return;
    }

    setSyncing(true);
    setError(null);
    try {
      if (enabled) {
        await setHealthSyncEnabled({ enabled: false });
        return;
      }
      await requestStepCountAccess();
      await setHealthSyncEnabled({ enabled: true });
    } catch (toggleError) {
      const message = errorMessage(
        toggleError,
        "Could not update Apple Health",
      );
      setError(message);
      Alert.alert("Apple Health", message);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <>
      <SectionTitle>Apple Health</SectionTitle>
      <Text type="text-detail" color="#9CA3AF">
        Steps are saved so your group week can include them.
      </Text>
      <View
        style={{
          marginTop: 12,
          minHeight: 52,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        }}
      >
        <Text type="text-medium" style={{ flex: 1 }}>
          {enabled ? "Connected" : "Not connected"}
        </Text>
        <SmallButton
          label={
            syncing
              ? enabled
                ? "Disconnecting..."
                : "Connecting..."
              : enabled
                ? "Disconnect"
                : "Connect"
          }
          onPress={() => void onToggle()}
          disabled={syncing || Platform.OS !== "ios"}
          primary={!enabled}
        />
      </View>
      {error ? (
        <Text type="text-detail" color="#F87171">
          {error}
        </Text>
      ) : null}
    </>
  );
}

function AddFriendForm() {
  const sendFriendRequest = useMutation(
    api.friends.sendFriendRequest.sendFriendRequest,
  );
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{
    text: string;
    error: boolean;
  } | null>(null);

  const onSend = async () => {
    if (sending) return;
    setSending(true);
    setMessage(null);
    try {
      const result = await sendFriendRequest({ email });
      setEmail("");
      setMessage({
        text:
          result.status === "accepted"
            ? "You're now friends."
            : "If that email has an account, they'll get your request.",
        error: false,
      });
    } catch (sendError) {
      setMessage({
        text: errorMessage(sendError, "Could not send request"),
        error: true,
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="friend@email.com"
          placeholderTextColor="#6B7280"
          accessibilityLabel="Friend's email"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          inputMode="email"
          editable={!sending}
          onSubmitEditing={() => void onSend()}
          style={inputStyle}
        />
        <SmallButton
          label={sending ? "Sending..." : "Send"}
          onPress={() => void onSend()}
          disabled={sending || !email.trim()}
          primary
        />
      </View>
      {message ? (
        <Text type="text-detail" color={message.error ? "#F87171" : "#9CA3AF"}>
          {message.text}
        </Text>
      ) : null}
    </View>
  );
}

function PersonRow({
  entry,
  children,
}: {
  entry: FriendEntry;
  children: ReactNode;
}) {
  return (
    <View
      style={{
        minHeight: 52,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderTopWidth: 1,
        borderTopColor: "#1F2937",
      }}
    >
      <Ionicons name="person-circle-outline" size={24} color="#9CA3AF" />
      <Text type="text-medium" style={{ flex: 1 }}>
        {nameOf(entry)}
      </Text>
      {children}
    </View>
  );
}

export default function YouScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const data = useQuery(api.friends.listFriends.listFriends);
  const liftMaxes = useQuery(api.liftMaxes.listLiftMaxes.listLiftMaxes);
  const liftSummary =
    liftMaxes && liftMaxes.length > 0
      ? liftMaxes.map((max) => max.name).join(", ")
      : "So 75% on a workout becomes a weight";
  const respond = useMutation(
    api.friends.respondToFriendRequest.respondToFriendRequest,
  );
  const removeFriend = useMutation(api.friends.removeFriend.removeFriend);
  const reorderFriends = useMutation(
    api.friends.reorderFriends.reorderFriends,
  ).withOptimisticUpdate((localStore, args) => {
    const current = localStore.getQuery(
      api.friends.listFriends.listFriends,
      {},
    );
    if (!current) return;
    const rank = new Map(args.profileIds.map((id, index) => [id, index]));
    localStore.setQuery(
      api.friends.listFriends.listFriends,
      {},
      {
        ...current,
        friends: [...current.friends].sort(
          (a, b) =>
            (rank.get(a.profileId) ?? Infinity) -
            (rank.get(b.profileId) ?? Infinity),
        ),
      },
    );
  });
  const { width: screenWidth } = useWindowDimensions();
  // Rows need an explicit width inside Sortable.Flex; content is capped at
  // 640px with 20px horizontal padding on each side.
  const rowWidth = Math.max(Math.min(screenWidth, 640) - 40, 0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const { signOut } = useAuthActions();
  const [signingOut, setSigningOut] = useState(false);

  const confirmSignOut = () => {
    if (signingOut) return;
    Alert.alert("Log out?", "You can sign back in any time.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log out",
        style: "destructive",
        onPress: () => {
          setSigningOut(true);
          void signOut()
            .catch((error: unknown) =>
              Alert.alert(
                "Could not log out",
                errorMessage(error, "Could not log out"),
              ),
            )
            .finally(() => setSigningOut(false));
        },
      },
    ]);
  };

  const run = (
    id: string,
    action: () => Promise<unknown>,
    fallback: string,
  ) => {
    if (busyId) return;
    setBusyId(id);
    void action()
      .catch((error: unknown) =>
        Alert.alert(fallback, errorMessage(error, fallback)),
      )
      .finally(() => setBusyId(null));
  };

  const confirmRemove = (entry: FriendEntry) => {
    Alert.alert(
      "Remove friend?",
      `You and ${nameOf(entry)} will stop seeing each other in the feed.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () =>
            run(
              entry.friendshipId,
              () => removeFriend({ friendshipId: entry.friendshipId }),
              "Could not remove friend",
            ),
        },
      ],
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: "black" }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: "100%",
          maxWidth: 640,
          alignSelf: "center",
          paddingTop: insets.top + 8,
          paddingHorizontal: 20,
          paddingBottom: 36,
        }}
      >
        <CalorieAppHeader title="You" />

        {data === undefined ? (
          <Text type="text-detail" color="#9CA3AF" style={{ marginTop: 24 }}>
            Loading...
          </Text>
        ) : data === null ? (
          <Text type="text-detail" color="#9CA3AF" style={{ marginTop: 24 }}>
            Sign in to add friends.
          </Text>
        ) : !data.me.displayName ? (
          <View style={{ marginTop: 24, gap: 12 }}>
            <Text type="text-semibold">Choose a display name</Text>
            <Text type="text-detail" color="#9CA3AF">
              This is how friends will see you in the feed.
            </Text>
            <DisplayNameEditor initialName="" />
          </View>
        ) : (
          <>
            <View style={{ marginTop: 24, gap: 8 }}>
              <Text type="text-detail" color="#9CA3AF">
                Display name
              </Text>
              {editingName ? (
                <DisplayNameEditor
                  initialName={data.me.displayName}
                  onDone={() => setEditingName(false)}
                />
              ) : (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <Text type="text-semibold">{data.me.displayName}</Text>
                  <SmallButton
                    label="Edit"
                    onPress={() => setEditingName(true)}
                  />
                </View>
              )}
            </View>

            <MacroTrackingSection enabled={data.me.macroTrackingEnabled} />

            <SectionTitle>Saved meals</SectionTitle>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Manage saved meals"
              onPress={() => router.push("/(authenticated)/saved-meals")}
              style={({ pressed }) => ({
                minHeight: 52,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "#262626",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: 14,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <View style={{ flex: 1, paddingVertical: 12, gap: 2 }}>
                <Text type="text-semibold">Manage saved meals</Text>
                <Text type="text-detail" color="#9CA3AF">
                  {data.me.macroTrackingEnabled
                    ? "Reuse calories, protein, and any macros you saved"
                    : "Reuse calories, protein, and a description"}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
            </Pressable>

            <SectionTitle>1-rep maxes</SectionTitle>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Manage 1-rep maxes"
              onPress={() => router.push("/(authenticated)/lift-maxes")}
              style={({ pressed }) => ({
                minHeight: 52,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "#262626",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: 14,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <View style={{ flex: 1, paddingVertical: 12, gap: 2 }}>
                <Text type="text-semibold">Manage 1-rep maxes</Text>
                <Text type="text-detail" color="#9CA3AF" numberOfLines={2}>
                  {liftSummary}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
            </Pressable>

            <AppleHealthSection enabled={data.me.healthSyncEnabled} />

            <SectionTitle>Add a friend by email</SectionTitle>
            <AddFriendForm />

            {data.incoming.length > 0 ? (
              <>
                <SectionTitle>Requests</SectionTitle>
                {data.incoming.map((entry) => (
                  <PersonRow key={entry.friendshipId} entry={entry}>
                    <SmallButton
                      label="Decline"
                      disabled={busyId !== null}
                      onPress={() =>
                        run(
                          entry.friendshipId,
                          () =>
                            respond({
                              friendshipId: entry.friendshipId,
                              accept: false,
                            }),
                          "Could not decline request",
                        )
                      }
                    />
                    <SmallButton
                      label="Accept"
                      primary
                      disabled={busyId !== null}
                      onPress={() =>
                        run(
                          entry.friendshipId,
                          () =>
                            respond({
                              friendshipId: entry.friendshipId,
                              accept: true,
                            }),
                          "Could not accept request",
                        )
                      }
                    />
                  </PersonRow>
                ))}
              </>
            ) : null}

            <SectionTitle>Friends</SectionTitle>
            {data.friends.length === 0 ? (
              <Text type="text-detail" color="#6B7280">
                No friends yet
              </Text>
            ) : (
              <>
                <Text
                  type="text-detail"
                  color="#6B7280"
                  style={{ marginBottom: 8 }}
                >
                  Hold and drag to reorder. Your feed uses this order.
                </Text>
                <View style={{ width: "100%", alignSelf: "stretch" }}>
                  <Sortable.Flex
                    flexDirection="column"
                    flexWrap="nowrap"
                    itemEntering={null}
                    itemExiting={null}
                    itemsLayoutTransitionMode="reorder"
                    dragActivationDelay={220}
                    width="fill"
                    enableActiveItemSnap={false}
                    activeItemScale={1.03}
                    onDragEnd={({ order }) => {
                      const nextFriends = order(data.friends);
                      void reorderFriends({
                        profileIds: nextFriends.map(
                          (friend) => friend.profileId,
                        ),
                      });
                    }}
                  >
                    {data.friends.map((entry) => (
                      <View
                        key={entry.friendshipId}
                        style={{ width: rowWidth, backgroundColor: "black" }}
                      >
                        <PersonRow entry={entry}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Remove ${nameOf(entry)}`}
                            disabled={busyId !== null}
                            hitSlop={8}
                            onPress={() => confirmRemove(entry)}
                            style={{ padding: 6 }}
                          >
                            <Ionicons
                              name="person-remove-outline"
                              size={18}
                              color="#9CA3AF"
                            />
                          </Pressable>
                        </PersonRow>
                      </View>
                    ))}
                  </Sortable.Flex>
                </View>
              </>
            )}

            {data.outgoing.length > 0 ? (
              <>
                <SectionTitle>Sent</SectionTitle>
                {data.outgoing.map((entry) => (
                  <PersonRow key={entry.friendshipId} entry={entry}>
                    <SmallButton
                      label="Cancel"
                      disabled={busyId !== null}
                      onPress={() =>
                        run(
                          entry.friendshipId,
                          () =>
                            removeFriend({ friendshipId: entry.friendshipId }),
                          "Could not cancel request",
                        )
                      }
                    />
                  </PersonRow>
                ))}
              </>
            ) : null}

            <SectionTitle>WODs</SectionTitle>
            <View style={{ gap: 10 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View all workouts"
                onPress={() => router.push("/(authenticated)/wods")}
                style={({ pressed }) => ({
                  minHeight: 52,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: "#262626",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: 14,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <View style={{ flex: 1, paddingVertical: 12, gap: 2 }}>
                  <Text type="text-semibold">View workouts</Text>
                  <Text type="text-detail" color="#9CA3AF">
                    Browse every workout
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View workout calendar"
                onPress={() => router.push("/(authenticated)/wod-calendar")}
                style={({ pressed }) => ({
                  minHeight: 52,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: "#262626",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: 14,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <View style={{ flex: 1, paddingVertical: 12, gap: 2 }}>
                  <Text type="text-semibold">View workout calendar</Text>
                  <Text type="text-detail" color="#9CA3AF">
                    See the workout for each day
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
              </Pressable>
            </View>
          </>
        )}

        {data !== null ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log out"
            onPress={confirmSignOut}
            disabled={signingOut}
            style={({ pressed }) => ({
              marginTop: 48,
              minHeight: 52,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: "#262626",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              opacity: signingOut ? 0.5 : pressed ? 0.7 : 1,
            })}
          >
            <Ionicons name="log-out-outline" size={18} color="#F87171" />
            <Text type="text-semibold" color="#F87171">
              {signingOut ? "Logging out..." : "Log out"}
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}
