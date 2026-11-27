import type { Recipe } from '../../shared/types/recipe';
import type { GenerateMealResponse } from '../../shared/types/types';

/** A saved recipe as the meal Recipe Detail (and a shared recipe) shows. */
export function toMeal(recipe: Recipe): GenerateMealResponse {
    return {
        mealName: recipe.recipeName,
        ingredients: recipe.ingredients.map((ingredient) => ({
            ...ingredient,
        })),
        instructions: [...recipe.instructions],
        ...(recipe.notes && { notes: recipe.notes }),
        ...(recipe.stepPhotos && { stepPhotos: recipe.stepPhotos }),
        ...(recipe.seasonings && { seasonings: [...recipe.seasonings] }),
    };
}
