import type { IngredientInfo } from '../../shared/types/types';

/**
 * The kinds of fat shown (USDA 606). Monounsaturated and polyunsaturated
 * (645, 646) wait for Nutrition Lab to return them with each food, so they
 * need no lookup by name; add them here then.
 */
export const FAT_KINDS = [
    { key: 'saturatedFatPer100g', label: 'Saturated fat' },
] as const;

export type FatKind = (typeof FAT_KINDS)[number]['key'];

/** Whether two foods' total fat per 100 g agree (to 0.5 g or 5%). */
export function sameFat(own: number | undefined, lookedUp: number | undefined) {
    if (lookedUp === undefined) return false;
    if (own === undefined) return true;
    return Math.abs(own - lookedUp) <= Math.max(0.5, lookedUp * 0.05);
}

/**
 * A food's kinds of fat per 100 g: its own, else those of the database
 * food its name looks up, when that food's total fat is this one's (a label or corrected numbers may be another food). A
 * recipe food (servings) has only what it carries.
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
