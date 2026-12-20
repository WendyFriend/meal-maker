import type { IngredientInfo } from '../../shared/types/types';

/**
 * The kinds of fat (USDA 606, 645 and 646). Saturated fat comes with most
 * foods; monounsaturated and polyunsaturated only from a lookup of the
 * database food a name means (Nutrition Lab's food detail).
 */
export const FAT_KINDS = [
    { key: 'saturatedFatPer100g', label: 'Saturated fat' },
    { key: 'monounsaturatedFatPer100g', label: 'Monounsaturated fat' },
    { key: 'polyunsaturatedFatPer100g', label: 'Polyunsaturated fat' },
] as const;

export type FatKind = (typeof FAT_KINDS)[number]['key'];

/** Whether two foods' total fat per 100 g agree (to 0.5 g or 5%). */
export function sameFat(own: number | undefined, lookedUp: number | undefined) {
    if (lookedUp === undefined) return false;
    if (own === undefined) return true;
    return Math.abs(own - lookedUp) <= Math.max(0.5, lookedUp * 0.05);
}

/**
 * A food's kinds of fat per 100 g: its own, else a looked-up database
 * food's when that food's total fat is this one's (a label, a food of
 * one's own or corrected numbers may be another food). A recipe food
 * (servings) has only what it carries.
 */
export function fatKindsOf(
    ingredient: IngredientInfo,
    lookup: IngredientInfo | undefined,
): Partial<Record<FatKind, number>> {
    const database =
        !ingredient.servingWeight &&
        lookup &&
        sameFat(ingredient.fatPer100g, lookup.fatPer100g)
            ? lookup
            : undefined;
    return Object.fromEntries(
        FAT_KINDS.map(({ key }) => [key, ingredient[key] ?? database?.[key]]),
    );
}
