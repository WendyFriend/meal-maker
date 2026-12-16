import { expect, it } from 'vitest';
import { browseFoods, type FoodTag } from './browseFoods';

const names = (...tags: FoodTag[]) => browseFoods(tags).map(({ name }) => name);

it('narrows the everyday foods by every chosen tag', () => {
    expect(browseFoods().length).toBeGreaterThan(30);
    expect(names('plant-based')).not.toContain('Eggs');
    expect(names('vegetarian')).toContain('Eggs');
    expect(names('vegetarian')).not.toContain('Salmon');
    expect(names('high-protein')).toContain('Chicken breast');
    // Oats have protein, but not a fifth of their calories.
    expect(names('high-protein')).not.toContain('Oats');
    expect(names('high-fibre')).toContain('Chia seeds');
    expect(names('low-carb')).not.toContain('Banana');
    expect(names('plant-based', 'high-protein')).toEqual(
        expect.arrayContaining(['Tofu, firm', 'Lentils, cooked']),
    );
    expect(names('plant-based', 'high-protein')).not.toContain('Eggs');
});

it('keeps every food unique, with calories', () => {
    const foods = browseFoods();
    expect(new Set(foods.map(({ fdcId }) => fdcId)).size).toBe(foods.length);
    for (const food of foods) expect(food.per100g.kcal).toBeGreaterThan(0);
});
