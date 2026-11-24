import type { MealIngredient } from './types';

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
};
