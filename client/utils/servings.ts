import type { MealIngredient } from '../../shared/types/types';
import { pieceWeightOf } from './pieces';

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
 * A row's amount: grams, servings for a recipe food (`servingWeight`), or
 * pieces for a food counted in pieces (`pieceWeight`, "2 walnuts"). `weight`
 * always stays grams, so nutrition never depends on the unit.
 */
type Portion = {
    weight: number;
    servingWeight?: number;
    pieceWeight?: number;
    /** A recipe food weighed in grams rather than servings. */
    inGrams?: true;
};

/** Grams in one of the row's unit; 1 for grams. */
function unitWeight(portion: Portion) {
    if (amountUnit(portion) === 'g') return 1;
    return portion.servingWeight ?? portion.pieceWeight ?? 1;
}

export function amountOf(portion: Portion) {
    return amountUnit(portion) === 'g'
        ? portion.weight
        : servingsOf({
              weight: portion.weight,
              servingWeight: unitWeight(portion),
          });
}

/** The amount as shown: grams to 0.1 ("12.5"), or servings and pieces in
    halves ("1½"). */
export function formatAmount(portion: Portion) {
    return amountUnit(portion) === 'g'
        ? String(Number(portion.weight.toFixed(1)))
        : formatServings(amountOf(portion));
}

/** Grams for an amount typed or stepped in the row's unit (to 0.1 g). */
export function weightFromAmount(portion: Portion, amount: number) {
    return Math.round(amount * unitWeight(portion) * 10) / 10;
}

/**
 * One stepper tap: 5 g, half a serving, half a big piece (an apple) or one
 * small one (a walnut).
 */
export function amountStep(portion: Portion) {
    if (portion.inGrams) return 5;
    if (portion.servingWeight !== undefined) return 0.5;
    if (portion.pieceWeight !== undefined)
        return portion.pieceWeight >= 50 ? 0.5 : 1;
    return 5;
}

/** The unit after the amount: "g", "srv" or "pc". */
export function amountUnit(portion: Portion) {
    if (portion.inGrams) return 'g';
    return portion.servingWeight !== undefined
        ? 'srv'
        : portion.pieceWeight !== undefined
          ? 'pc'
          : 'g';
}

export function servingsLabel(count: number) {
    return `${formatServings(count)} ${count === 1 ? 'serving' : 'servings'}`;
}

/**
 * A food's unit tapped: a recipe food switches servings ↔ grams, a
 * countable one grams ↔ pieces (`pieceWeightOf` its name). The weight is
 * unchanged, only how it is shown and stepped.
 */
export function toggledUnit<T extends Portion & { name: string }>(
    ingredient: T,
): T {
    if (ingredient.servingWeight !== undefined) {
        const next = { ...ingredient };
        if (next.inGrams) delete next.inGrams;
        else next.inGrams = true;
        return next;
    }
    if (ingredient.pieceWeight !== undefined) {
        const grams = { ...ingredient };
        delete grams.pieceWeight;
        return grams;
    }
    const pieceWeight = pieceWeightOf(ingredient.name);
    return pieceWeight ? { ...ingredient, pieceWeight } : ingredient;
}

/** Whether a food's unit can be switched (`toggledUnit`). */
export const canToggleUnit = (ingredient: Portion & { name: string }) =>
    ingredient.servingWeight !== undefined ||
    ingredient.pieceWeight !== undefined ||
    Boolean(pieceWeightOf(ingredient.name));
