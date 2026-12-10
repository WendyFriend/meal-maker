import { expect, it } from 'vitest';
import { labelIngredient } from './labelFood';

it('adds a scanned label as one printed serving, with nothing to look up', () => {
    const yogurt = labelIngredient('Yogurt pouch', {
        nutrition: {
            caloriesPer100g: 85,
            proteinPer100g: 4,
            carbohydratePer100g: 11,
            fatPer100g: 2.8,
            calciumPer100g: 130,
        },
        basis: '100g',
        warnings: [],
        servingGrams: 90,
    });
    expect(yogurt).toMatchObject({
        name: 'Yogurt pouch',
        weight: 90,
        caloriesPer100g: 85,
        calciumPer100g: 130,
    });
    expect(yogurt.nutritionUnavailable).toBeUndefined();
    expect(yogurt.unavailableMicronutrients).toContain('ironPer100g');
    expect(yogurt.unavailableMicronutrients).not.toContain('calciumPer100g');
});

it('starts at 100 g without a serving size', () => {
    expect(
        labelIngredient('Oats', {
            nutrition: {
                caloriesPer100g: 379,
                proteinPer100g: 13,
                carbohydratePer100g: 60,
                fatPer100g: 7,
            },
            basis: '100g',
            warnings: [],
        }).weight,
    ).toBe(100);
});
