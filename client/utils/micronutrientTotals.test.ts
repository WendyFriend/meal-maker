import { expect, it } from 'vitest';
import type { MealIngredient, UserIngredient } from '../../shared/types/types';
import { micronutrientTotals } from './micronutrientTotals';

const millet: MealIngredient = {
    name: 'Millet',
    weight: 200,
    caloriesPer100g: 119,
    proteinPer100g: 3.5,
    carbohydratePer100g: 23.7,
    fatPer100g: 1,
    ironPer100g: 0.6,
    unavailableMicronutrients: ['cholinePer100g'],
};

const savedMillet = {
    ingredientId: 'saved-millet',
    name: 'millet',
    caloriesPer100g: 119,
    proteinPer100g: 3.5,
    carbohydratePer100g: 23.7,
    fatPer100g: 1,
    ironPer100g: 9,
    cholinePer100g: 9.4,
} as UserIngredient;

it('fills a logged food’s missing values from the food saved under its name', () => {
    const { totals, contributions } = micronutrientTotals([millet], {}, [
        savedMillet,
    ]);
    // Choline was added in My Foods after the meal was logged.
    expect(totals.cholinePer100g).toBeCloseTo(18.8);
    expect(contributions.cholinePer100g?.missing).toEqual([]);
    // The meal's own value stays.
    expect(totals.ironPer100g).toBeCloseTo(1.2);
});

it('leaves a value missing without a saved food', () => {
    const { totals, contributions } = micronutrientTotals([millet], {});
    expect(totals.cholinePer100g).toBeUndefined();
    expect(contributions.cholinePer100g?.missing).toEqual(['Millet']);
});
