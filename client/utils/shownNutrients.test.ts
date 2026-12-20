import { expect, it } from 'vitest';
import {
    NUTRIENT_SETTING_GROUPS,
    parseHiddenNutrients,
    shownNutrientsLabel,
} from './shownNutrients';

it('offers the facts’ detail rows, then every Key nutrient', () => {
    expect(NUTRIENT_SETTING_GROUPS.map(({ title }) => title)).toEqual([
        'Nutrition facts',
        'Key nutrients',
    ]);
    expect(
        NUTRIENT_SETTING_GROUPS[1].nutrients.map(({ label }) => label),
    ).toEqual(expect.arrayContaining(['Fibre', 'Iron', 'Vitamin B12']));
});

it('reads saved hidden nutrients, dropping ones no longer offered', () => {
    expect(parseHiddenNutrients(['ironPer100g', 'iodine', 4])).toEqual([
        'ironPer100g',
    ]);
    expect(parseHiddenNutrients('ironPer100g')).toEqual([]);
    expect(shownNutrientsLabel([])).toBe('All');
    expect(shownNutrientsLabel(['ironPer100g'])).toBe('13 of 14');
});
