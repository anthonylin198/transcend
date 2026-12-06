import { useRef, useState } from "react";
import { api } from "@transcend/convex";
import { useMutation } from "convex/react";
import { View } from "react-native";
import CaloriePage, {
  CaloriePrimaryButton,
} from "@/components/calories/CaloriePage";
import MacroNutritionFields from "@/components/calories/MacroNutritionFields";
import NutritionFields, {
  MAX_NUTRITION_DESCRIPTION_LENGTH,
  sanitizeCalories,
  sanitizeProtein,
} from "@/components/calories/NutritionFields";
import {
  applyCreateSavedMealOptimisticUpdate,
  applyUpdateSavedMealOptimisticUpdate,
} from "@/components/calories/savedMealOptimistic";
import Text from "@/components/ui/Text";
import { useMacroTrackingEnabled } from "@/hooks/useMacroTrackingEnabled";
import {
  parseCaloriesInput,
  parseOptionalMacroInput,
  parseProteinInput,
} from "@/utils/calorieWeek";

type SavedMealFormProps = {
  savedMealId?: string;
  initialCalories?: string;
  initialProtein?: string;
  initialFat?: string;
  initialCarbs?: string;
  initialFiber?: string;
  initialDescription?: string;
  onDone: () => void;
};

export default function SavedMealForm({
  savedMealId,
  initialCalories = "",
  initialProtein = "",
  initialFat = "",
  initialCarbs = "",
  initialFiber = "",
  initialDescription = "",
  onDone,
}: SavedMealFormProps) {
  const editing = Boolean(savedMealId);
  const createSavedMeal = useMutation(
    api.savedMeals.createSavedMeal.createSavedMeal,
  ).withOptimisticUpdate((localStore, args) => {
    applyCreateSavedMealOptimisticUpdate(localStore, args);
  });
  const updateSavedMeal = useMutation(
    api.savedMeals.updateSavedMeal.updateSavedMeal,
  ).withOptimisticUpdate((localStore, args) => {
    applyUpdateSavedMealOptimisticUpdate(localStore, args);
  });

  const trackMacros = useMacroTrackingEnabled();
  const savingRef = useRef(false);
  const [calories, setCalories] = useState(() =>
    sanitizeCalories(initialCalories),
  );
  const [protein, setProtein] = useState(() => sanitizeProtein(initialProtein));
  const [fat, setFat] = useState(() => sanitizeProtein(initialFat));
  const [carbs, setCarbs] = useState(() => sanitizeProtein(initialCarbs));
  const [fiber, setFiber] = useState(() => sanitizeProtein(initialFiber));
  const [description, setDescription] = useState(() =>
    initialDescription.slice(0, MAX_NUTRITION_DESCRIPTION_LENGTH),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const requestClose = () => {
    if (savingRef.current) return;
    onDone();
  };

  const onSave = async () => {
    if (savingRef.current) return;

    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      setError("Add a description so you can find this meal.");
      return;
    }
    const parsedCalories = parseCaloriesInput(calories);
    const parsedProtein = parseProteinInput(protein);
    if (parsedCalories === null) {
      setError("Calories must be a whole number of 0 or more.");
      return;
    }
    if (parsedProtein === null) {
      setError("Protein must be 0 or more, with up to one decimal place.");
      return;
    }
    const parsedFat = trackMacros ? parseOptionalMacroInput(fat) : null;
    const parsedCarbs = trackMacros ? parseOptionalMacroInput(carbs) : null;
    const parsedFiber = trackMacros ? parseOptionalMacroInput(fiber) : null;
    if (parsedFat && !parsedFat.ok) {
      setError("Fat must be 0 or more, with up to one decimal place.");
      return;
    }
    if (parsedCarbs && !parsedCarbs.ok) {
      setError(
        "Carbohydrates must be 0 or more, with up to one decimal place.",
      );
      return;
    }
    if (parsedFiber && !parsedFiber.ok) {
      setError("Fiber must be 0 or more, with up to one decimal place.");
      return;
    }
    const macroArgs =
      trackMacros && parsedFat?.ok && parsedCarbs?.ok && parsedFiber?.ok
        ? {
            fatG: parsedFat.value,
            carbsG: parsedCarbs.value,
            fiberG: parsedFiber.value,
          }
        : {};

    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      if (savedMealId) {
        await updateSavedMeal({
          savedMealId: savedMealId as never,
          calories: parsedCalories,
          proteinG: parsedProtein,
          ...macroArgs,
          description: trimmedDescription,
        });
      } else {
        await createSavedMeal({
          calories: parsedCalories,
          proteinG: parsedProtein,
          ...macroArgs,
          description: trimmedDescription,
        });
      }
      onDone();
    } catch (saveError) {
      const message =
        saveError instanceof Error ? saveError.message : "Could not save meal";
      setError(message);
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <CaloriePage
      title={editing ? "Edit Meal" : "New Meal"}
      onBack={requestClose}
      footer={
        <View style={{ gap: 12 }}>
          {error ? (
            <Text type="text-detail" color="#F87171">
              {error}
            </Text>
          ) : null}
          <CaloriePrimaryButton
            label={saving ? "Saving..." : "Save Meal"}
            disabled={saving}
            onPress={() => void onSave()}
          />
        </View>
      }
    >
      {trackMacros ? (
        <MacroNutritionFields
          calories={calories}
          protein={protein}
          fat={fat}
          carbs={carbs}
          fiber={fiber}
          description={description}
          onCalories={(value) => {
            setCalories(value);
            setError(null);
          }}
          onProtein={(value) => {
            setProtein(value);
            setError(null);
          }}
          onFat={(value) => {
            setFat(value);
            setError(null);
          }}
          onCarbs={(value) => {
            setCarbs(value);
            setError(null);
          }}
          onFiber={(value) => {
            setFiber(value);
            setError(null);
          }}
          onDescription={(value) => {
            setDescription(value);
            setError(null);
          }}
          editable={!saving}
          descriptionLabel="Description"
          descriptionPlaceholder="Chicken and rice"
          descriptionFirst
          autoFocus="description"
        />
      ) : (
        <NutritionFields
          calories={calories}
          protein={protein}
          description={description}
          onCalories={(value) => {
            setCalories(value);
            setError(null);
          }}
          onProtein={(value) => {
            setProtein(value);
            setError(null);
          }}
          onDescription={(value) => {
            setDescription(value);
            setError(null);
          }}
          editable={!saving}
          descriptionLabel="Description"
          descriptionPlaceholder="Chicken and rice"
          descriptionFirst
          autoFocus="description"
        />
      )}
    </CaloriePage>
  );
}
