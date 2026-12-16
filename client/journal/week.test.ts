import { expect, it } from 'vitest';
import type { JournalEntry } from '../../shared/types/journal';
import {
    averageDay,
    averageDayIngredients,
    chartMax,
    weekDays,
    weekStart,
    weekTotals,
} from './week';
import { addDays } from './nutrition';
import { macroShares } from '../utils/nutrition';

it('runs weeks Monday to Sunday', () => {
    // 27 Nov 2026 is a Friday.
    expect(weekStart('2026-11-27')).toBe('2026-11-23');
    expect(weekStart('2026-11-23')).toBe('2026-11-23');
    expect(weekStart('2026-11-29')).toBe('2026-11-23');
    expect(weekDays('2026-11-30')).toEqual([
        '2026-11-30',
        '2026-12-01',
        '2026-12-02',
        '2026-12-03',
        '2026-12-04',
        '2026-12-05',
        '2026-12-06',
    ]);
    expect(addDays('2026-11-23', -7)).toBe('2026-11-16');
});

const meal = (day: string, hour: number, grams: number): JournalEntry => ({
    id: `${day}-${hour}`,
    eatenAt: new Date(
        Number(day.slice(0, 4)),
        Number(day.slice(5, 7)) - 1,
        Number(day.slice(8)),
        hour,
    ).toISOString(),
    mealName: 'Meal',
    ingredients: [
        {
            name: 'Oats',
            weight: grams,
            caloriesPer100g: 400,
            proteinPer100g: 10,
            carbohydratePer100g: 60,
            fatPer100g: 10,
            fiberPer100g: 10,
        },
    ],
});

it('totals each local day and averages only the days logged', () => {
    const days = weekDays('2026-11-23');
    const totals = weekTotals(days, [
        meal('2026-11-23', 8, 100),
        meal('2026-11-23', 23, 100),
        meal('2026-11-25', 0, 200),
    ]);
    expect(totals[0]).toMatchObject({
        day: '2026-11-23',
        logged: true,
        calories: 800,
        protein: 20,
        fiber: 20,
    });
    expect(totals[1]).toMatchObject({ logged: false, calories: 0 });
    expect(totals[2]).toMatchObject({ logged: true, calories: 800 });
    // Two logged days of 800 kcal: an 800 kcal average, not 800 × 2 / 7.
    expect(averageDay(totals)).toMatchObject({ loggedDays: 2, calories: 800 });
    expect(averageDay(weekTotals(days, []))).toMatchObject({
        loggedDays: 0,
        calories: 0,
    });
});

it('splits the calories by macro and rounds the chart up', () => {
    expect(macroShares({ carbohydrate: 60, protein: 10, fat: 10 })).toEqual({
        carbohydrate: 240 / 370,
        protein: 40 / 370,
        fat: 90 / 370,
    });
    expect(macroShares({ carbohydrate: 0, protein: 0, fat: 0 })).toEqual({
        carbohydrate: 0,
        protein: 0,
        fat: 0,
    });
    expect(chartMax([1800, 2380])).toBe(2500);
    expect(chartMax([2400])).toBe(3000);
    expect(chartMax([])).toBe(2000);
});

it('makes the week one average day of foods for Key nutrients', () => {
    const days = weekDays('2026-11-23');
    const foods = averageDayIngredients(days, [
        meal('2026-11-23', 8, 100),
        meal('2026-11-23', 18, 300),
        meal('2026-11-25', 8, 200),
    ]);
    // Oats once, 600 g over the two days logged.
    expect(foods).toHaveLength(1);
    expect(foods[0]).toMatchObject({ name: 'Oats', weight: 300 });
    expect(averageDayIngredients(days, [])).toEqual([]);
});
