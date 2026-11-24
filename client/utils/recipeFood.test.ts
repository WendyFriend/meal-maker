import { expect, it } from 'vitest';
import { recipeAsFood } from './recipeFood';

const flour = {
    name: 'Flour',
    weight: 600,
    caloriesPer100g: 350,
    proteinPer100g: 12,
    carbohydratePer100g: 72,
    fatPer100g: 1,
    ironPer100g: 1.2,
};
const water = {
    name: 'Water',
    weight: 300,
    caloriesPer100g: 0,
    proteinPer100g: 0,
    carbohydratePer100g: 0,
    fatPer100g: 0,
};
const recipe = {
    userId: 'u',
    recipeName: 'Bread rolls',
    instructions: [],
    servings: 6,
};

it('turns a batch into one food per 100 g, starting at one serving', () => {
    const food = recipeAsFood({
        ...recipe,
        ingredients: [flour, { ...water, ironPer100g: 0 }],
    });
    expect(food).toMatchObject({
        name: 'Bread rolls',
        servingWeight: 150,
        caloriesPer100g: 233.333,
        proteinPer100g: 8,
        ironPer100g: 0.8,
    });
    // Water's fibre is unknown, so the batch's is too (not zero).
    expect(food).not.toHaveProperty('fiberPer100g');
    expect(food?.unavailableMicronutrients).toContain('calciumPer100g');
    expect(food?.unavailableMicronutrients).not.toContain('ironPer100g');
});

it('skips recipes whose nutrition is unknown', () => {
    expect(
        recipeAsFood({
            ...recipe,
            ingredients: [flour, { ...water, nutritionUnavailable: true }],
        }),
    ).toBeUndefined();
});
