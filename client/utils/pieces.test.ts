import { expect, it } from 'vitest';
import { parseTypedAmount, pieceWeightOf, withTypedAmount } from './pieces';

it.each([
    ['2 walnuts', 'walnuts', { pieces: 2 }],
    ['2 whole walnuts', 'walnuts', { pieces: 2 }],
    ['an apple', 'apple', { pieces: 1 }],
    ['½ avocado', 'avocado', { pieces: 0.5 }],
    ['1/2 avocado', 'avocado', { pieces: 0.5 }],
    ['3 cherry tomatoes', 'cherry tomatoes', { pieces: 3 }],
    ['2 slices of toast', 'toast', { pieces: 2 }],
    ['10g walnuts', 'walnuts', { grams: 10 }],
    ['10 g walnuts', 'walnuts', { grams: 10 }],
    ['walnuts 10 grams', 'walnuts', { grams: 10 }],
    ['100g of rice', 'rice', { grams: 100 }],
    ['walnuts 2', 'walnuts', { pieces: 2 }],
    ['Walnuts x2', 'Walnuts', { pieces: 2 }],
    ['walnuts × 3', 'walnuts', { pieces: 3 }],
    ['walnuts 2 pcs', 'walnuts', { pieces: 2 }],
    ['walnuts, 2', 'walnuts', { pieces: 2 }],
    ['walnuts two', 'walnuts', { pieces: 2 }],
    ['two walnuts', 'walnuts', { pieces: 2 }],
    ['avocado half', 'avocado', { pieces: 0.5 }],
])('reads "%s"', (typed, name, amount) => {
    expect(parseTypedAmount(typed)).toEqual({ name, amount });
});

it('keeps names that only start with a number, or have none', () => {
    for (const typed of [
        '5 spice powder',
        '2 quinoa',
        'quinoa 2',
        'apple',
        'almond milk',
        'one pot pasta',
    ])
        expect(parseTypedAmount(typed)).toEqual({ name: typed });
});

it('knows pieces by the whole name, its last word or a description', () => {
    expect(pieceWeightOf('Walnuts')).toBe(4);
    expect(pieceWeightOf('English walnuts')).toBe(4);
    expect(pieceWeightOf('Peaches, yellow, raw')).toBe(150);
    expect(pieceWeightOf('Cherry tomatoes')).toBe(17);
    expect(pieceWeightOf('Apple juice')).toBeUndefined();
});

it('weighs a typed amount: pieces stay pieces, servings for a recipe food', () => {
    const walnuts = { name: 'Walnuts', weight: 100 };
    expect(withTypedAmount(walnuts, { pieces: 2 })).toEqual({
        name: 'Walnuts',
        weight: 8,
        pieceWeight: 4,
    });
    expect(withTypedAmount(walnuts, { grams: 10 })).toEqual({
        name: 'Walnuts',
        weight: 10,
    });
    expect(
        withTypedAmount(
            { name: 'Buns', weight: 143, servingWeight: 143 },
            {
                pieces: 2,
            },
        ),
    ).toEqual({ name: 'Buns', weight: 286, servingWeight: 143 });
    expect(
        withTypedAmount({ name: 'Quinoa', weight: 100 }, { pieces: 2 }),
    ).toEqual({ name: 'Quinoa', weight: 100 });
});

it('weighs a recipe food typed in grams in grams', () => {
    const roll = { name: 'Bread rolls', weight: 150, servingWeight: 150 };
    expect(withTypedAmount(roll, { grams: 200 })).toEqual({
        ...roll,
        weight: 200,
        inGrams: true,
    });
    expect(withTypedAmount(roll, { pieces: 2 })).toEqual({
        ...roll,
        weight: 300,
    });
});
