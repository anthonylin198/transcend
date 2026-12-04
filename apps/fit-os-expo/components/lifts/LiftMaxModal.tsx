import { useRef, useState } from "react";
import { api } from "@transcend/convex";
import { useMutation } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  TextInput,
  View,
} from "react-native";
import {
  applyDeleteLiftMaxOptimisticUpdate,
  applySetLiftMaxOptimisticUpdate,
} from "@/components/lifts/liftMaxOptimistic";
import Text from "@/components/ui/Text";
import { appFonts } from "@/constants/fonts";
import {
  formatWeightNumber,
  parseWeightInput,
  sanitizeWeight,
} from "@/utils/weight";

export type LiftMaxTarget = {
  name: string;
  saved: {
    _id: string;
    pounds: number;
  } | null;
};

function LiftMaxForm({
  name,
  saved,
  onClose,
}: {
  name: string;
  saved: LiftMaxTarget["saved"];
  onClose: () => void;
}) {
  const setLiftMax = useMutation(
    api.liftMaxes.setLiftMax.setLiftMax,
  ).withOptimisticUpdate(applySetLiftMaxOptimisticUpdate);
  const deleteLiftMax = useMutation(
    api.liftMaxes.deleteLiftMax.deleteLiftMax,
  ).withOptimisticUpdate(applyDeleteLiftMaxOptimisticUpdate);
  const savingRef = useRef(false);
  const [weight, setWeight] = useState(
    saved ? formatWeightNumber(saved.pounds) : "",
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const requestClose = () => {
    if (savingRef.current) return;
    onClose();
  };

  const onSave = async () => {
    if (savingRef.current) return;
    const parsed = parseWeightInput(weight);
    if (parsed === null) {
      setError("Enter a weight in pounds");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await setLiftMax({
        liftMaxId:
          saved && !saved._id.startsWith("optimistic")
            ? (saved._id as never)
            : undefined,
        name,
        pounds: parsed,
      });
      onClose();
    } catch (saveError) {
      const message =
        saveError instanceof Error
          ? saveError.message
          : "Could not save 1-rep max";
      setError(message);
      savingRef.current = false;
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!saved || saved._id.startsWith("optimistic") || savingRef.current) {
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await deleteLiftMax({ liftMaxId: saved._id as never });
      onClose();
    } catch (removeError) {
      const message =
        removeError instanceof Error
          ? removeError.message
          : "Could not remove 1-rep max";
      setError(message);
      savingRef.current = false;
      setSaving(false);
    }
  };

  const onRemove = () => {
    if (savingRef.current) return;
    Alert.alert("Remove 1-rep max?", `${name} will be cleared.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => void remove() },
    ]);
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={requestClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.64)",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <Pressable
            accessibilityLabel="Dismiss 1-rep max"
            accessibilityRole="button"
            onPress={requestClose}
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
            }}
          />
          <View
            accessibilityViewIsModal
            style={{
              zIndex: 1,
              alignSelf: "center",
              width: "100%",
              maxWidth: 420,
              backgroundColor: "#111111",
              borderRadius: 16,
              borderWidth: 1,
              borderColor: "#2A2A2A",
              padding: 20,
              gap: 16,
            }}
          >
            <View style={{ gap: 4 }}>
              <Text type="heading-4" accessibilityRole="header">
                {saved ? "Edit 1-rep max" : "Add 1-rep max"}
              </Text>
              <Text type="text-detail" color="#9CA3AF">
                {name}
              </Text>
            </View>

            <View style={{ gap: 6 }}>
              <Text type="text-detail" color="#9CA3AF">
                Pounds
              </Text>
              <TextInput
                value={weight}
                onChangeText={(value) => {
                  setWeight(sanitizeWeight(value));
                  setError(null);
                }}
                keyboardType="decimal-pad"
                inputMode="decimal"
                placeholder="0.0"
                placeholderTextColor="#6B7280"
                accessibilityLabel={`${name} 1-rep max in pounds`}
                editable={!saving}
                autoFocus
                style={{
                  color: "#F9FAFB",
                  borderBottomWidth: 1,
                  borderBottomColor: "#374151",
                  fontFamily: appFonts.semiBold,
                  fontSize: 28,
                  lineHeight: 36,
                  paddingVertical: 8,
                }}
              />
            </View>

            {error ? (
              <Text type="text-detail" color="#F87171">
                {error}
              </Text>
            ) : null}

            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable
                accessibilityRole="button"
                onPress={requestClose}
                disabled={saving}
                style={{
                  flex: 1,
                  minHeight: 48,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: "#374151",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: saving ? 0.6 : 1,
                }}
              >
                <Text type="text-semibold">Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => void onSave()}
                disabled={saving}
                style={{
                  flex: 1,
                  minHeight: 48,
                  borderRadius: 10,
                  backgroundColor: saving ? "#374151" : "#F3F4F6",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  type="text-semibold"
                  color={saving ? "#9CA3AF" : "#111827"}
                >
                  {saving ? "Saving..." : "Save"}
                </Text>
              </Pressable>
            </View>

            {saved ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${name} 1-rep max`}
                onPress={onRemove}
                disabled={saving}
                style={{
                  minHeight: 36,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  opacity: saving ? 0.5 : 1,
                }}
              >
                <Ionicons name="trash-outline" size={16} color="#F87171" />
                <Text type="text-semibold" color="#F87171">
                  Remove
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function LiftMaxModal({
  lift,
  onClose,
}: {
  lift: LiftMaxTarget | null;
  onClose: () => void;
}) {
  if (!lift) return null;
  return (
    <LiftMaxForm
      key={`${lift.name}:${lift.saved?._id ?? "new"}`}
      name={lift.name}
      saved={lift.saved}
      onClose={onClose}
    />
  );
}
