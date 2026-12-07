import { useEffect, useRef } from "react";
import { TextInput, View } from "react-native";
import {
  MAX_NUTRITION_DESCRIPTION_LENGTH,
  sanitizeCalories,
  sanitizeProtein,
} from "@/components/calories/NutritionFields";
import {
  suggestMissingMacro,
  type MacroSlot,
} from "@/components/calories/macroFill";
import Text from "@/components/ui/Text";
import { appFonts } from "@/constants/fonts";

const amountStyle = {
  color: "#F9FAFB",
  borderBottomWidth: 1,
  borderBottomColor: "#374151",
  fontFamily: appFonts.semiBold,
  fontSize: 28,
  lineHeight: 36,
  paddingVertical: 8,
} as const;

const descriptionStyle = {
  color: "#F9FAFB",
  borderBottomWidth: 1,
  borderBottomColor: "#374151",
  fontFamily: appFonts.regular,
  fontSize: 18,
  lineHeight: 24,
  paddingVertical: 8,
} as const;

const macroValueStyle = {
  color: "#F9FAFB",
  borderBottomWidth: 1,
  borderBottomColor: "#374151",
  fontFamily: appFonts.semiBold,
  fontSize: 16,
  lineHeight: 22,
  paddingVertical: 4,
} as const;

function FieldLabel({ children }: { children: string }) {
  return (
    <Text type="text-detail" color="#9CA3AF">
      {children}
    </Text>
  );
}

function MacroCell({
  label,
  accessibilityLabel,
  value,
  onChange,
  editable,
}: {
  label: string;
  accessibilityLabel: string;
  value: string;
  onChange: (value: string) => void;
  editable: boolean;
}) {
  return (
    <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
      <Text
        type="text-detail"
        color="#9CA3AF"
        numberOfLines={1}
        style={{ fontSize: 12, lineHeight: 16 }}
      >
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={(next) => onChange(sanitizeProtein(next))}
        keyboardType="decimal-pad"
        inputMode="decimal"
        placeholder="0"
        placeholderTextColor="#6B7280"
        accessibilityLabel={accessibilityLabel}
        editable={editable}
        style={macroValueStyle}
      />
    </View>
  );
}

type MacroNutritionFieldsProps = {
  calories: string;
  protein: string;
  fat: string;
  carbs: string;
  fiber: string;
  description: string;
  onCalories: (value: string) => void;
  onProtein: (value: string) => void;
  onFat: (value: string) => void;
  onCarbs: (value: string) => void;
  onFiber: (value: string) => void;
  onDescription: (value: string) => void;
  editable?: boolean;
  descriptionLabel: string;
  descriptionPlaceholder: string;
  descriptionFirst?: boolean;
  autoFocus?: "calories" | "description";
};

export default function MacroNutritionFields({
  calories,
  protein,
  fat,
  carbs,
  fiber,
  description,
  onCalories,
  onProtein,
  onFat,
  onCarbs,
  onFiber,
  onDescription,
  editable = true,
  descriptionLabel,
  descriptionPlaceholder,
  descriptionFirst = false,
  autoFocus = "calories",
}: MacroNutritionFieldsProps) {
  const managed = useRef<{ slot: MacroSlot; value: string } | null>(null);
  const skipSlot = useRef<MacroSlot | null>(null);
  const seenCalories = useRef(calories);

  const values: Record<MacroSlot, string> = { protein, carbs, fat };
  const writeMacro = (slot: MacroSlot, value: string) => {
    if (slot === "protein") onProtein(value);
    if (slot === "carbs") onCarbs(value);
    if (slot === "fat") onFat(value);
  };

  const editMacro = (slot: MacroSlot, value: string) => {
    if (managed.current?.slot === slot && value !== managed.current.value) {
      managed.current = null;
      skipSlot.current = slot;
    } else if (skipSlot.current && skipSlot.current !== slot) {
      skipSlot.current = null;
    }
    writeMacro(slot, value);
  };

  useEffect(() => {
    if (!editable) return;

    if (seenCalories.current !== calories) {
      seenCalories.current = calories;
      skipSlot.current = null;
    }

    const suggestion = suggestMissingMacro({
      calories,
      protein: managed.current?.slot === "protein" ? "" : protein,
      carbs: managed.current?.slot === "carbs" ? "" : carbs,
      fat: managed.current?.slot === "fat" ? "" : fat,
    });

    if (!suggestion || suggestion.slot === skipSlot.current) {
      if (!managed.current) return;
      const slot = managed.current.slot;
      managed.current = null;
      if (values[slot] !== "") writeMacro(slot, "");
      return;
    }

    if (values[suggestion.slot] === suggestion.value) {
      managed.current = suggestion;
      return;
    }

    managed.current = suggestion;
    writeMacro(suggestion.slot, suggestion.value);
  }, [calories, protein, carbs, fat, editable]);

  const descriptionField = (
    <View style={{ gap: 6 }}>
      <FieldLabel>{descriptionLabel}</FieldLabel>
      <TextInput
        value={description}
        onChangeText={onDescription}
        maxLength={MAX_NUTRITION_DESCRIPTION_LENGTH}
        placeholder={descriptionPlaceholder}
        placeholderTextColor="#6B7280"
        accessibilityLabel={descriptionLabel}
        editable={editable}
        autoFocus={autoFocus === "description"}
        style={descriptionStyle}
      />
    </View>
  );

  const amountFields = (
    <>
      <View style={{ gap: 6 }}>
        <FieldLabel>Calories</FieldLabel>
        <TextInput
          value={calories}
          onChangeText={(value) => onCalories(sanitizeCalories(value))}
          keyboardType="number-pad"
          inputMode="numeric"
          placeholder="0"
          placeholderTextColor="#6B7280"
          accessibilityLabel="Calories"
          editable={editable}
          autoFocus={autoFocus === "calories"}
          style={amountStyle}
        />
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <MacroCell
          label="Protein"
          accessibilityLabel="Protein in grams"
          value={protein}
          onChange={(value) => editMacro("protein", value)}
          editable={editable}
        />
        <MacroCell
          label="Carbs"
          accessibilityLabel="Carbohydrates in grams"
          value={carbs}
          onChange={(value) => editMacro("carbs", value)}
          editable={editable}
        />
        <MacroCell
          label="Fat"
          accessibilityLabel="Fat in grams"
          value={fat}
          onChange={(value) => editMacro("fat", value)}
          editable={editable}
        />
        <MacroCell
          label="Fiber"
          accessibilityLabel="Fiber in grams"
          value={fiber}
          onChange={onFiber}
          editable={editable}
        />
      </View>
    </>
  );

  return (
    <View style={{ gap: 16 }}>
      {descriptionFirst ? descriptionField : null}
      {amountFields}
      {descriptionFirst ? null : descriptionField}
    </View>
  );
}
