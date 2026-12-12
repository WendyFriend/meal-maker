import {
    MICRONUTRIENTS,
    type MicronutrientKey,
} from '../../shared/micronutrients';
import type {
    IngredientInfo,
    MealIngredient,
    NutritionLabelScan,
} from '../../shared/types/types';
import { newIngredient } from './mealIngredient';

/** A label's food: its per-100 g values, nothing looked up by name. */
export function labelFood(
    name: string,
    nutrition: NutritionLabelScan['nutrition'],
): IngredientInfo {
    const unavailable: MicronutrientKey[] = MICRONUTRIENTS.flatMap(({ key }) =>
        nutrition[key] === undefined ? [key] : [],
    );
    return {
        ...nutrition,
        name,
        ...(unavailable.length && { unavailableMicronutrients: unavailable }),
    };
}

/** A label's food as a meal ingredient: one printed serving, else 100 g. */
export function labelIngredient(
    name: string,
    scan: NutritionLabelScan,
    photoUrl?: string,
): MealIngredient {
    return {
        ...newIngredient(labelFood(name, scan.nutrition)),
        weight: scan.servingGrams ?? 100,
        ...(photoUrl && { photoUrl }),
    };
}
