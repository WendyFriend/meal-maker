import type { MealIngredient } from '../../shared/types/types';

export function hasUnavailableNutrition(ingredients: MealIngredient[]) {
    return ingredients.some(
        (ingredient) =>
            ingredient.weight > 0 && ingredient.nutritionUnavailable,
    );
}

/**
 * The foods totals leave out, by name (each once): those with no nutrition
 * at all, then those with no fibre (fibre leaves them out), so a note can
 * say which to fix rather than only that something is missing.
 */
export function missingNutritionNames(ingredients: MealIngredient[]) {
    const included = ingredients.filter(({ weight }) => weight > 0);
    const names = (list: MealIngredient[]) => [
        ...new Set(list.map(({ name }) => name.trim()).filter(Boolean)),
    ];
    const nutrition = names(
        included.filter(({ nutritionUnavailable }) => nutritionUnavailable),
    );
    const fiber = names(
        included.filter(
            ({ fiberPer100g, nutritionUnavailable }) =>
                !nutritionUnavailable &&
                !(
                    typeof fiberPer100g === 'number' &&
                    Number.isFinite(fiberPer100g) &&
                    fiberPer100g >= 0
                ),
        ),
    ).filter((name) => !nutrition.includes(name));
    return { nutrition, fiber };
}

export function knownNutritionIngredients(ingredients: MealIngredient[]) {
    return ingredients.filter(
        (ingredient) =>
            ingredient.weight > 0 && !ingredient.nutritionUnavailable,
    );
}

export function totalNutrition(ingredients: MealIngredient[]) {
    return ingredients.reduce(
        (total, ingredient) => {
            const portion = ingredient.weight / 100;
            total.calories += ingredient.caloriesPer100g * portion;
            total.protein += ingredient.proteinPer100g * portion;
            total.carbohydrate += ingredient.carbohydratePer100g * portion;
            total.fat += ingredient.fatPer100g * portion;
            return total;
        },
        { calories: 0, protein: 0, carbohydrate: 0, fat: 0 },
    );
}

type MacroGrams = { carbohydrate: number; protein: number; fat: number };

/** Each macro's share of the calories (4, 4 and 9 kcal per gram), 0 to 1. */
export function macroShares({ carbohydrate, protein, fat }: MacroGrams) {
    const kcal = {
        carbohydrate: carbohydrate * 4,
        protein: protein * 4,
        fat: fat * 9,
    };
    const total = kcal.carbohydrate + kcal.protein + kcal.fat;
    return {
        carbohydrate: total > 0 ? kcal.carbohydrate / total : 0,
        protein: total > 0 ? kcal.protein / total : 0,
        fat: total > 0 ? kcal.fat / total : 0,
    };
}

/** The same shares in percent, as the overview's macro bar takes them. */
export function macroPercentagesOf(totals: MacroGrams) {
    const shares = macroShares(totals);
    return {
        carbohydrate: shares.carbohydrate * 100,
        protein: shares.protein * 100,
        fat: shares.fat * 100,
    };
}

export function macroPercentages(ingredients: MealIngredient[]) {
    return macroPercentagesOf(totalNutrition(ingredients));
}

export function totalFiber(ingredients: MealIngredient[]) {
    const included = ingredients.filter(({ weight }) => weight > 0);
    const known = included.filter(
        ({ fiberPer100g }) =>
            typeof fiberPer100g === 'number' &&
            Number.isFinite(fiberPer100g) &&
            fiberPer100g >= 0,
    );
    return {
        grams: known.reduce(
            (sum, ingredient) =>
                sum + (ingredient.fiberPer100g! * ingredient.weight) / 100,
            0,
        ),
        available: included.length > 0 && known.length === included.length,
        incomplete: known.length < included.length,
        hasKnown: known.length > 0,
    };
}

/**
 * The calorie track's full width for a list of ingredients: twice the
 * largest portion, rounded up to 100 kcal and at least 500, so bars compare
 * across rows and leave room for bigger portions.
 */
export function calorieScale(ingredients: MealIngredient[]) {
    const largest = Math.max(
        0,
        ...ingredients.map((ingredient) =>
            ingredient.nutritionUnavailable
                ? 0
                : (ingredient.caloriesPer100g * ingredient.weight) / 100,
        ),
    );
    return Math.max(500, Math.ceil((largest * 2) / 100) * 100);
}

/** A share of a Daily Value as shown beside its bar: "<1%" below one. */
export function dailyValueText(percentage: number) {
    return percentage > 0 && percentage < 1
        ? '<1%'
        : `${Math.round(percentage)}%`;
}
