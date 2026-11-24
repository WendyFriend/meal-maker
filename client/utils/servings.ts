import type { MealIngredient } from '../../shared/types/types';

export const MAX_SERVINGS = 99;

/** A recipe's servings: a whole number from 1 (unset or invalid is 1). */
export function recipeServings(servings: number | undefined) {
    return servings && Number.isInteger(servings) && servings >= 1
        ? Math.min(servings, MAX_SERVINGS)
        : 1;
}

/**
 * The ingredients for `eaten` of a recipe's `servings`, e.g. 2 of 6 bread
 * rolls: every weight scaled, to 0.1 g. Nutrition is per 100 g, so totals
 * follow.
 */
export function servingPortion(
    ingredients: MealIngredient[],
    eaten: number,
    servings: number,
): MealIngredient[] {
    if (eaten === servings) return ingredients;
    const factor = eaten / servings;
    return ingredients.map((ingredient) => ({
        ...ingredient,
        weight: Math.round(ingredient.weight * factor * 10) / 10,
    }));
}

/** "1", "½", "1½"; other amounts as typed, e.g. "1.25". */
export function formatServings(count: number) {
    if (!Number.isInteger(count * 2)) return String(Number(count.toFixed(2)));
    const whole = Math.floor(count);
    const half = count - whole >= 0.5;
    if (!half) return String(whole);
    return whole ? `${whole}½` : '½';
}

/** How many servings a recipe food's weight is (to 0.01). */
export function servingsOf({
    weight,
    servingWeight,
}: {
    weight: number;
    servingWeight: number;
}) {
    return Math.round((weight / servingWeight) * 100) / 100;
}

/**
 * A row's amount: grams, or servings for a recipe food (`servingWeight`).
 * `weight` always stays grams, so nutrition never depends on the unit.
 */
type Portion = { weight: number; servingWeight?: number };

export function amountOf({ weight, servingWeight }: Portion) {
    return servingWeight === undefined
        ? weight
        : servingsOf({ weight, servingWeight });
}

/** Grams for an amount typed or stepped in the row's unit (to 0.1 g). */
export function weightFromAmount({ servingWeight }: Portion, amount: number) {
    return Math.round(amount * (servingWeight ?? 1) * 10) / 10;
}

/** One stepper tap: 5 g, or half a serving. */
export function amountStep({ servingWeight }: Portion) {
    return servingWeight === undefined ? 5 : 0.5;
}

export function servingsLabel(count: number) {
    return `${formatServings(count)} ${count === 1 ? 'serving' : 'servings'}`;
}
