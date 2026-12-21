import { expect, it } from 'vitest';
import type { MealIngredient } from '../../shared/types/types';
import { missingNutritionNames } from './nutrition';

const food = (
    name: string,
    extra: Partial<MealIngredient> = {},
): MealIngredient => ({
    name,
    weight: 100,
    caloriesPer100g: 100,
    proteinPer100g: 5,
    carbohydratePer100g: 10,
    fatPer100g: 2,
    fiberPer100g: 1,
    ...extra,
});

it('names the foods with no nutrition, then those with no fibre, each once', () => {
    expect(
        missingNutritionNames([
            food('Rice'),
            food('House sauce', { nutritionUnavailable: true }),
            food('Tofu', { fiberPer100g: undefined }),
            food('Tofu', { fiberPer100g: undefined }),
            // Not eaten: not counted either way.
            food('Bun', { weight: 0, fiberPer100g: undefined }),
        ]),
    ).toEqual({ nutrition: ['House sauce'], fiber: ['Tofu'] });
});
