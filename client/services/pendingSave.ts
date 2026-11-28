import type { JournalEntryInput } from '../../shared/types/journal';
import type { IngredientInfo } from '../../shared/types/types';
import { nextPlanTime } from '../journal/planMeal';
import { localDateValue } from '../journal/nutrition';
import { normalizeIngredientName } from '../utils/Ingredient';
import { getUserIngredients, saveUserIngredient } from './ingredientService';
import { getJournalEntries, saveJournalEntry } from './journalService';
import { saveRecipe, type RecipeInput } from './recipeService';

/**
 * Something a guest tried to keep (from a shared recipe or day), held on
 * this device while they create an account or sign in, then saved.
 */
export type PendingSave =
    | { kind: 'recipe'; recipe: RecipeInput }
    | { kind: 'meals'; meals: JournalEntryInput[] }
    | { kind: 'ingredient'; ingredient: IngredientInfo };

const STORAGE_KEY = 'meal-maker-pending-save';

export function holdPendingSave(item: PendingSave) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(item));
    } catch {
        // Storage blocked: signing in on this page still saves it (kept in
        // memory by the page).
    }
}

/** The held item, removed so it is saved once. */
export function takePendingSave(): PendingSave | undefined {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        localStorage.removeItem(STORAGE_KEY);
        return stored ? (JSON.parse(stored) as PendingSave) : undefined;
    } catch {
        return undefined;
    }
}

/** Where a saved item is shown, and what to say. */
export const savedTo = {
    recipe: { message: 'Saved to My Recipes.', path: '/my-recipes' },
    meals: { message: 'Saved to My Diary.', path: '/my-diary' },
    ingredient: { message: 'Saved to My Foods.', path: '/my-foods' },
} as const;

/** Saves the item to the signed-in account. */
export async function savePending(item: PendingSave) {
    if (item.kind === 'recipe') {
        await saveRecipe(item.recipe);
    } else if (item.kind === 'ingredient') {
        // A food already in My Foods under that name stays as it is.
        const key = normalizeIngredientName(item.ingredient.name);
        const saved = await getUserIngredients();
        if (!saved.some(({ name }) => normalizeIngredientName(name) === key))
            await saveUserIngredient(item.ingredient);
    } else {
        // Each meal goes to its own day, after what is already planned
        // there, in the order shown.
        const planned = new Map<string, { eatenAt: string }[]>();
        for (const meal of item.meals) {
            const day = localDateValue(new Date(meal.eatenAt));
            if (!planned.has(day))
                planned.set(day, await getJournalEntries(day));
            const entries = planned.get(day)!;
            const eatenAt = nextPlanTime(day, entries);
            await saveJournalEntry({ ...meal, eatenAt });
            entries.push({ eatenAt });
        }
    }
    return savedTo[item.kind];
}
