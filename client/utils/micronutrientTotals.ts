import type {
    IngredientInfo,
    MealIngredient,
    UserIngredient,
} from '../../shared/types/types';
import { normalizeIngredientName } from './Ingredient';
import {
    MICRONUTRIENTS,
    type MicronutrientValues,
} from '../../shared/micronutrients';
import type {
    MicronutrientContributions,
    NutrientContribution,
} from '../meal-generator/components/MicronutrientContributors';
import {
    hasMicronutrientValue,
    micronutrientLookupKey,
} from '../services/micronutrientService';

/**
 * One nutrient across a meal: each ingredient's value per 100 g (from
 * `valueOf`) times its weight. The total sums the ingredients with a value
 * (undefined when none has one); the contribution says who gave what, most
 * first, and who has no value.
 */
export function nutrientTotal(
    ingredients: MealIngredient[],
    valueOf: (ingredient: MealIngredient) => unknown,
): { total: number | undefined; contribution: NutrientContribution } {
    let total = 0;
    let hasKnownValue = false;
    const missing: string[] = [];
    const byIngredient = new Map<string, { name: string; amount: number }>();
    for (const ingredient of ingredients) {
        const { weight, name } = ingredient;
        if (!Number.isFinite(weight) || weight < 0) {
            missing.push(name);
            continue;
        }
        if (weight === 0) continue;
        const value = valueOf(ingredient);
        const amount =
            typeof value === 'number' && Number.isFinite(value) && value >= 0
                ? (value * weight) / 100
                : NaN;
        if (!Number.isFinite(amount)) {
            missing.push(name);
            continue;
        }
        total += amount;
        hasKnownValue = true;
        if (amount > 0) {
            const key = micronutrientLookupKey(name);
            const previous = byIngredient.get(key);
            byIngredient.set(key, {
                name,
                amount: (previous?.amount ?? 0) + amount,
            });
        }
    }
    return {
        total: hasKnownValue && Number.isFinite(total) ? total : undefined,
        contribution: {
            ingredients: [...byIngredient.values()].sort(
                (a, b) => b.amount - a.amount,
            ),
            missing: [...new Set(missing)],
        },
    };
}

/**
 * A meal's vitamins and minerals: each ingredient's own value, else the
 * one the person gave the food saved in My Foods under its name (`saved`:
 * a meal logged before a value was added there gains it, as a saved food's
 * photo shows on meals logged before it), else its looked-up one
 * (`lookups`, by `micronutrientLookupKey`), unless marked unavailable.
 */
export function micronutrientTotals(
    ingredients: MealIngredient[],
    lookups: Record<string, IngredientInfo>,
    saved: readonly UserIngredient[] = [],
) {
    const totals: MicronutrientValues = {};
    const contributions: MicronutrientContributions = {};
    const filled = saved.length
        ? ingredients.map((ingredient) =>
              withSavedMicronutrients(ingredient, saved),
          )
        : ingredients;
    for (const { key } of MICRONUTRIENTS) {
        const { total, contribution } = nutrientTotal(filled, (ingredient) =>
            hasMicronutrientValue(ingredient[key])
                ? ingredient[key]
                : ingredient.unavailableMicronutrients?.includes(key)
                  ? undefined
                  : lookups[micronutrientLookupKey(ingredient.name)]?.[key],
        );
        contributions[key] = contribution;
        if (total !== undefined) totals[key] = total;
    }
    return { totals, contributions };
}

/**
 * A food with the values it lacks taken from the food saved in My Foods
 * under its name (the ones the person gave it there win over "unavailable"),
 * so a value added in My Foods shows on meals logged before it.
 */
export function withSavedMicronutrients<
    T extends MealIngredient | IngredientInfo,
>(ingredient: T, saved: readonly UserIngredient[] | undefined): T {
    const key = normalizeIngredientName(ingredient.name);
    const food = saved?.find(
        (candidate) => normalizeIngredientName(candidate.name) === key,
    );
    if (!food) return ingredient;
    const filled = MICRONUTRIENTS.filter(
        (nutrient) =>
            !hasMicronutrientValue(ingredient[nutrient.key]) &&
            hasMicronutrientValue(food[nutrient.key]),
    ).map((nutrient) => nutrient.key);
    if (!filled.length) return ingredient;
    const unavailable = ingredient.unavailableMicronutrients?.filter(
        (nutrient) => !filled.includes(nutrient),
    );
    return {
        ...ingredient,
        ...Object.fromEntries(
            filled.map((nutrient) => [nutrient, food[nutrient]]),
        ),
        unavailableMicronutrients: unavailable?.length
            ? unavailable
            : undefined,
    };
}
