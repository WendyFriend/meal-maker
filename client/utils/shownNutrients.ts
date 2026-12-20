import { TARGET_NUTRIENTS } from './dailyTargets';
import { nutrientFacts, type NutrientId } from './nutrientFoods';

/**
 * Nutrients someone can choose to see or hide (Profile › Nutrients shown):
 * the nutrition facts' detail rows, then Key nutrients. Calories, fat,
 * carbohydrate and protein always show. A nutrient added here (a fat's
 * kinds, another vitamin) appears in the setting by itself, shown until
 * hidden, as only the hidden ones are saved.
 */
export type ChoosableNutrient =
    | 'saturatedFatPer100g'
    | 'monounsaturatedFatPer100g'
    | 'polyunsaturatedFatPer100g'
    | 'sugarPer100g'
    | NutrientId;

export const NUTRIENT_SETTING_GROUPS: {
    title: string;
    note: string;
    /** `icon`: Key nutrients' own icon (NutrientIcon). */
    nutrients: { id: ChoosableNutrient; label: string; icon?: NutrientId }[];
}[] = [
    {
        title: 'Nutrition facts',
        note: 'Under fat and carbohydrate on a food’s nutrition.',
        nutrients: [
            { id: 'saturatedFatPer100g', label: 'Saturated fat' },
            { id: 'monounsaturatedFatPer100g', label: 'Monounsaturated fat' },
            { id: 'polyunsaturatedFatPer100g', label: 'Polyunsaturated fat' },
            { id: 'sugarPer100g', label: 'Total sugars' },
        ],
    },
    {
        title: 'Key nutrients',
        note: 'On meals, days, recipes and foods, with their daily targets.',
        nutrients: TARGET_NUTRIENTS.map((id) => ({
            id,
            label: nutrientFacts(id).label,
            icon: id,
        })),
    },
];

const CHOOSABLE = new Set<string>(
    NUTRIENT_SETTING_GROUPS.flatMap(({ nutrients }) =>
        nutrients.map(({ id }) => id),
    ),
);

/** The saved hidden nutrients, ignoring anything no longer offered. */
export function parseHiddenNutrients(value: unknown): ChoosableNutrient[] {
    return Array.isArray(value)
        ? value.filter((id): id is ChoosableNutrient => CHOOSABLE.has(id))
        : [];
}

/** "All", or how many of them show: "9 of 12". */
export function shownNutrientsLabel(hidden: readonly ChoosableNutrient[]) {
    return hidden.length
        ? `${CHOOSABLE.size - hidden.length} of ${CHOOSABLE.size}`
        : 'All';
}
