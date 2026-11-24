import type { Recipe } from '../../shared/types/recipe';
import type { IngredientInfo } from '../../shared/types/types';
import {
    MICRONUTRIENTS,
    type MicronutrientKey,
} from '../../shared/micronutrients';
import { hasUnavailableNutrition } from './nutrition';
import { recipeServings } from './servings';

/**
 * A food to add; a `servingWeight` (a recipe, or a food saved from one)
 * starts the row at one serving (otherwise 100 g) and makes its amount
 * servings.
 */
export type FoodSource = IngredientInfo;

const optionalFields = [
    'sugarPer100g',
    'saturatedFatPer100g',
    'fiberPer100g',
] as const;

function roundServing(grams: number) {
    return grams >= 10 ? Math.round(grams) : Math.round(grams * 10) / 10;
}

/**
 * A recipe as one food, e.g. a bread roll from a batch of 6: per-100 g
 * values of the whole batch, starting at one serving's weight. A value is
 * kept only when every ingredient has it (missing is not zero); missing
 * micronutrients are marked unavailable so the name never looks up another
 * food. Recipes with unknown macros can't be added this way.
 */
export function recipeAsFood(recipe: Recipe): FoodSource | undefined {
    const ingredients = recipe.ingredients.filter(
        (ingredient) => ingredient.weight > 0,
    );
    const total = ingredients.reduce((sum, { weight }) => sum + weight, 0);
    if (!total || hasUnavailableNutrition(ingredients)) return undefined;
    const per100g = (
        key: Exclude<keyof IngredientInfo, 'photoUrls' | 'photoCaptions'>,
    ) => {
        let amount = 0;
        for (const ingredient of ingredients) {
            const value = ingredient[key];
            if (typeof value !== 'number' || !Number.isFinite(value))
                return undefined;
            amount += (value * ingredient.weight) / 100;
        }
        return Math.round((amount / total) * 100 * 1000) / 1000;
    };
    const food: FoodSource = {
        name: recipe.recipeName,
        caloriesPer100g: per100g('caloriesPer100g'),
        proteinPer100g: per100g('proteinPer100g'),
        carbohydratePer100g: per100g('carbohydratePer100g'),
        fatPer100g: per100g('fatPer100g'),
        // To the gram (0.1 g for tiny servings): reads as a weight you'd
        // weigh, and moves calories by under 1 kcal.
        servingWeight: roundServing(total / recipeServings(recipe.servings)),
        ...(recipe.photoUrl && { photoUrl: recipe.photoUrl }),
    };
    for (const key of optionalFields) {
        const value = per100g(key);
        if (value !== undefined) food[key] = value;
    }
    const unavailable: MicronutrientKey[] = [];
    for (const { key } of MICRONUTRIENTS) {
        const value = per100g(key);
        if (value === undefined) unavailable.push(key);
        else food[key] = value;
    }
    if (unavailable.length) food.unavailableMicronutrients = unavailable;
    return food;
}
