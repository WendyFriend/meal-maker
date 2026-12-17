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

it('lists plant foods rich in a mineral, the most a serving gives first', () => {
    for (const tag of ['plant-iron', 'plant-calcium', 'plant-zinc'] as const) {
        const foods = browseFoods([tag]);
        expect(foods.length).toBe(10);
        const amounts = foods.map(({ rich }) => rich!.amount);
        expect(amounts).toEqual([...amounts].sort((a, b) => b - a));
        // Every one can be opened: its calories are known.
        for (const food of foods) expect(food.per100g.kcal).toBeGreaterThan(0);
    }
    expect(names('plant-calcium')[0]).toBe('Tofu, firm');
    expect(browseFoods(['plant-iron'])[0].rich).toMatchObject({
        unit: 'mg',
        name: 'iron',
        serving: '½ cup',
    });
    // Other tags still narrow it, keeping the order.
    expect(names('plant-zinc', 'high-protein')).not.toContain('Oats');
    expect(names('plant-zinc', 'high-protein')).toContain('Hemp seeds');
});
