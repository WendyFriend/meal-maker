import { describe, expect, it } from 'vitest';
import { mealHighlights } from './mealHighlights';

describe('mealHighlights', () => {
    it('picks what stands out', () => {
        const highlights = mealHighlights({
            calories: 294,
            protein: 25,
            percentages: { carbohydrate: 22, protein: 34, fat: 44 },
            fibre: 6.3,
        });
        expect(highlights.map(({ title }) => title)).toEqual([
            'High in protein',
            'High in fibre',
            'Low in carbs',
        ]);
        expect(highlights[0].detail).toBe('25 g protein, 34% of its calories.');
        expect(highlights[1].detail).toBe('6.3 g, 23% of your daily fibre.');
    });

    it('names vitamins and minerals at 20% of a day, with what they do', () => {
        const highlights = mealHighlights({
            calories: 520,
            protein: 30,
            percentages: { carbohydrate: 40, protein: 23, fat: 37 },
            fibre: 8,
            micronutrients: {
                ironPer100g: 7.2,
                vitaminCPer100g: 45,
                calciumPer100g: 130,
            },
        });
        expect(highlights.map(({ title }) => title)).toEqual([
            'High in protein',
            'High in fibre',
            'High in vitamin C',
            'High in iron',
        ]);
        expect(highlights[3].detail).toBe(
            '40% of your daily iron. Helps your blood carry oxygen to your muscles.',
        );
    });

    it('leaves the macros room when nothing else stands out', () => {
        const highlights = mealHighlights({
            calories: 900,
            protein: 40,
            percentages: { carbohydrate: 20, protein: 18, fat: 62 },
            fibre: 4,
            micronutrients: { zincPer100g: 1 },
        });
        expect(highlights.map(({ id }) => id)).toEqual([
            'protein',
            'fibre',
            'carbs',
        ]);
    });

    it('says nothing about an empty meal', () => {
        expect(
            mealHighlights({
                calories: 0,
                protein: 0,
                percentages: { carbohydrate: 0, protein: 0, fat: 0 },
            }),
        ).toEqual([]);
    });
});
