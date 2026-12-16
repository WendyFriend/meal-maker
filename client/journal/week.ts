import type { JournalEntry } from '../../shared/types/journal';
import {
    knownNutritionIngredients,
    totalFiber,
    totalNutrition,
} from '../utils/nutrition';
import type { MealIngredient } from '../../shared/types/types';
import { combineFoods } from './foodList';
import { addDays, dateOfDay, localDateValue } from './nutrition';

/** The Monday starting the week that holds `day` (weeks run Mon–Sun). */
export function weekStart(day: string) {
    const offset = (dateOfDay(day).getDay() + 6) % 7;
    return addDays(day, -offset);
}

export function weekDays(start: string) {
    return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export type DayTotals = {
    day: string;
    /** Something was logged that day (an empty day is not a 0 kcal day). */
    logged: boolean;
    calories: number;
    carbohydrate: number;
    protein: number;
    fat: number;
    fiber: number;
};

/** Everything eaten on a local day, across its meals. */
export function dayIngredients(day: string, entries: JournalEntry[]) {
    return entries
        .filter((entry) => localDateValue(new Date(entry.eatenAt)) === day)
        .flatMap((entry) => entry.ingredients);
}

/**
 * The week's foods as one average day (over the days with something logged,
 * as `averageDay`): each food once, its portions added up and shared out.
 */
export function averageDayIngredients(
    days: string[],
    entries: JournalEntry[],
): MealIngredient[] {
    const eaten = days.map((day) => dayIngredients(day, entries));
    const logged = eaten.filter((foods) => foods.length > 0).length;
    return logged
        ? combineFoods(eaten.flat()).map((food) => ({
              ...food,
              weight: food.weight / logged,
          }))
        : [];
}

/** Each day's totals, by the local day each meal was eaten. */
export function weekTotals(
    days: string[],
    entries: JournalEntry[],
): DayTotals[] {
    return days.map((day) => {
        const ingredients = dayIngredients(day, entries);
        const totals = totalNutrition(knownNutritionIngredients(ingredients));
        return {
            day,
            logged: ingredients.length > 0,
            ...totals,
            fiber: totalFiber(ingredients).grams,
        };
    });
}

/** The average over the days with something logged (as nutrition apps do). */
export function averageDay(days: DayTotals[]) {
    const logged = days.filter((day) => day.logged);
    const average = (key: keyof Omit<DayTotals, 'day' | 'logged'>) =>
        logged.length
            ? logged.reduce((sum, day) => sum + day[key], 0) / logged.length
            : 0;
    return {
        loggedDays: logged.length,
        calories: average('calories'),
        carbohydrate: average('carbohydrate'),
        protein: average('protein'),
        fat: average('fat'),
        fiber: average('fiber'),
    };
}

/**
 * The chart's top: a round number just above the biggest day (or the
 * average), in steps of 500 kcal, so the tallest bar nearly fills it.
 */
export function chartMax(values: number[]) {
    const largest = Math.max(0, ...values);
    return largest > 0 ? Math.ceil((largest * 1.05) / 500) * 500 : 2000;
}
