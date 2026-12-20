import {
    MICRONUTRIENTS,
    type MicronutrientKey,
    type MicronutrientValues,
} from '../../../shared/micronutrients';
import { dailyTargets } from '../../utils/dailyTargets';
import type { NutrientId } from './NutrientIcon';
import { MICRONUTRIENT_INFORMATION } from './micronutrientInformation';

/**
 * What stands out about a meal, as Airbnb lists a stay's highlights under
 * its title ("Self check-in", "Great location"): a few short lines worked
 * out from its totals. Thresholds follow everyday labelling: a fifth or
 * more of the calories from protein (or 25 g) is high protein, 6 g of
 * fibre is high in fibre (3 g a source), under a quarter of the calories
 * from carbs is low carb, and a vitamin or mineral is high at 20% of its
 * daily target (the FDA's "high in" share), with what it does for you.
 */
export type MealHighlight = {
    id: NutrientId;
    title: string;
    detail: string;
};

/** The FDA's "high in" / "excellent source" share: 20% of the target. */
const HIGH_IN_DAILY_VALUE = 20;
const MOST_HIGHLIGHTS = 4;
/** Room kept for vitamins and minerals when they stand out. */
const MOST_MACRO_HIGHLIGHTS = 2;

export function mealHighlights({
    calories,
    protein,
    percentages,
    fibre,
    micronutrients = {},
    targets = dailyTargets(null),
    shows = () => true,
}: {
    calories: number;
    protein: number;
    /** Each macro's share of the calories, in percent. */
    percentages: { carbohydrate: number; protein: number; fat: number };
    /** Grams, when every ingredient's fibre is known. */
    fibre?: number;
    /**
     * Known totals (from the ingredients with a value), so a claim made
     * from them only grows as missing values arrive.
     */
    micronutrients?: MicronutrientValues;
    /** The person's daily targets (the food label's by default). */
    targets?: ReturnType<typeof dailyTargets>;
    /** Fibre, vitamins and minerals the person chose to see. */
    shows?: (id: 'fibre' | MicronutrientKey) => boolean;
}): MealHighlight[] {
    if (calories <= 0) return [];
    const macros: MealHighlight[] = [];
    const proteinShare = Math.round(percentages.protein);
    if (proteinShare >= 20 || protein >= 25)
        macros.push({
            id: 'protein',
            title: 'High in protein',
            detail: `${Math.round(protein)} g protein, ${proteinShare}% of its calories.`,
        });
    if (fibre !== undefined && fibre >= 3 && shows('fibre'))
        macros.push({
            id: 'fibre',
            title: fibre >= 6 ? 'High in fibre' : 'A source of fibre',
            detail: `${Number(fibre.toFixed(1))} g, ${Math.round((fibre / targets.fibre) * 100)}% of your daily fibre.`,
        });
    const carbShare = Math.round(percentages.carbohydrate);
    if (carbShare < 25)
        macros.push({
            id: 'carbs',
            title: 'Low in carbs',
            detail: `Only ${carbShare}% of its calories come from carbs.`,
        });

    const nutrients: MealHighlight[] = MICRONUTRIENTS.map(({ key }) => ({
        key,
        share: Math.round(((micronutrients[key] ?? 0) / targets[key]) * 100),
    }))
        .filter(({ key, share }) => share >= HIGH_IN_DAILY_VALUE && shows(key))
        .sort((a, b) => b.share - a.share)
        .map(({ key, share }) => {
            const { name, benefit } = MICRONUTRIENT_INFORMATION[key];
            return {
                id: key,
                title: `High in ${name}`,
                detail: `${share}% of your daily ${name}. ${benefit}`,
            };
        });

    // Vitamins and minerals get the room the macros leave, and at least
    // what's left after two macros; either fills in when the other is short.
    const macroRoom = Math.max(
        MOST_MACRO_HIGHLIGHTS,
        MOST_HIGHLIGHTS - nutrients.length,
    );
    const shownMacros = macros.slice(0, macroRoom);
    return [
        ...shownMacros,
        ...nutrients.slice(0, MOST_HIGHLIGHTS - shownMacros.length),
    ];
}
