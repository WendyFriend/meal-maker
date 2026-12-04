import type { MealIngredient } from '../../shared/types/types';
import { commonFoodId } from './commonFoods';
import { normalizeIngredientName } from './Ingredient';

/** What `IngredientThumbnail` needs to pick a meal ingredient's picture. */
export function ingredientPicture(ingredient: MealIngredient) {
    return {
        name: ingredient.name,
        fdcId: ingredient.nutritionSource?.fdcId,
        // A recipe has no photo yet; its name can't pick one either.
        generic: ingredient.servingWeight !== undefined,
        photoUrl: ingredient.photoUrl,
    };
}

/**
 * The photo of a food saved in My Foods under `name`: it shows wherever
 * that name appears, including meals logged before the photo was added.
 */
export function savedFoodPhoto(
    saved: readonly { name: string; photoUrl?: string }[] | undefined,
    name: string,
) {
    const key = normalizeIngredientName(name);
    return saved?.find(
        (food) => food.photoUrl && normalizeIngredientName(food.name) === key,
    )?.photoUrl;
}

/**
 * Whether a food has a picture of its own to show (its photo, its food's
 * or the everyday food its name means), not just the bowl: the order
 * `IngredientThumbnail` picks in.
 */
export function hasFoodPicture({
    name,
    fdcId,
    generic = false,
    photoUrl,
}: {
    name: string;
    fdcId?: number;
    generic?: boolean;
    photoUrl?: string;
}) {
    if (photoUrl) return true;
    if (generic) return false;
    return fdcId !== undefined || commonFoodId(name) !== undefined;
}
