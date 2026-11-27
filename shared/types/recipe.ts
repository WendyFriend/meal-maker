import type { MealIngredient } from './types.js';

export type Recipe = {
    id?: string;
    userId: string;
    recipeName: string;
    ingredients: MealIngredient[];
    instructions: string[];
    /** How many servings the recipe makes, e.g. 6 bread rolls (1 if unset). */
    servings?: number;
    /** The user's photo, shown as the recipe's picture. */
    photoUrl?: string;
    /** Every photo, the cover included. */
    photoUrls?: string[];
    /** Optional captions, by photo URL. */
    photoCaptions?: Record<string, string>;
    /** Free notes under the steps ("add enough water to form a dough"). */
    notes?: string;
    /** Each step's photos, in step order (`instructions[i]`'s are `[i]`). */
    stepPhotos?: string[][];
    /** Spices and seasonings, one per line (no weights or nutrition). */
    seasonings?: Seasoning[];
};

/** A seasoning and how much, in words ("1 tsp", "a pinch", "to taste"). */
export type Seasoning = { name: string; amount?: string };
