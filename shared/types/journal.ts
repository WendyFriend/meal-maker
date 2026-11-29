import type { MealIngredient } from './types';

/** A snapshot of the portions eaten, independent of later saved-meal edits. */
export type JournalEntry = {
    id: string;
    eatenAt: string;
    mealName: string;
    ingredients: MealIngredient[];
    planPosition?: number;
    /** How it went, in the person's words ("so yummy, again!"). */
    note?: string;
    /** Photos of the meal, in order. */
    photoUrls?: string[];
};
/** A meal's note and photos, changed apart from what was eaten. */
export type MealNote = Pick<JournalEntry, 'note' | 'photoUrls'>;
export type JournalEntryInput = Omit<JournalEntry, 'id' | 'planPosition'>;
