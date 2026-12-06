import { TextInput, View } from "react-native";
import {
  MAX_NUTRITION_DESCRIPTION_LENGTH,
  sanitizeCalories,
  sanitizeProtein,
} from "@/components/calories/NutritionFields";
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
          onChange={onProtein}
          editable={editable}
        />
        <MacroCell
          label="Carbs"
          accessibilityLabel="Carbohydrates in grams"
          value={carbs}
          onChange={onCarbs}
          editable={editable}
        />
        <MacroCell
          label="Fat"
          accessibilityLabel="Fat in grams"
          value={fat}
          onChange={onFat}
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
