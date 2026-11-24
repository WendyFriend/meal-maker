import { expect, it } from 'vitest';
import {
    amountOf,
    amountStep,
    formatServings,
    recipeServings,
    servingPortion,
    weightFromAmount,
} from './servings';

const flour = {
    name: 'Flour',
    weight: 600,
    caloriesPer100g: 364,
    proteinPer100g: 10,
    carbohydratePer100g: 76,
    fatPer100g: 1,
};

it('scales every weight to the servings eaten, to 0.1 g', () => {
    const yeast = { ...flour, name: 'Yeast', weight: 7 };
    expect(
        servingPortion([flour, yeast], 2, 6).map(({ weight }) => weight),
    ).toEqual([200, 2.3]);
    // The whole batch is the recipe itself.
    const ingredients = [flour];
    expect(servingPortion(ingredients, 6, 6)).toBe(ingredients);
});

it('reads unset or invalid servings as 1 and shows halves', () => {
    expect(recipeServings(undefined)).toBe(1);
    expect(recipeServings(0)).toBe(1);
    expect(recipeServings(6)).toBe(6);
    expect([0.5, 1, 1.5].map(formatServings)).toEqual(['½', '1', '1½']);
});

it('counts a recipe food in servings and anything else in grams', () => {
    const roll = { weight: 215, servingWeight: 143 };
    expect(amountOf(roll)).toBe(1.5);
    expect(amountStep(roll)).toBe(0.5);
    expect(weightFromAmount(roll, 2)).toBe(286);
    const oats = { weight: 50 };
    expect([amountOf(oats), amountStep(oats)]).toEqual([50, 5]);
    expect(weightFromAmount(oats, 60)).toBe(60);
    expect(formatServings(1.25)).toBe('1.25');
});
