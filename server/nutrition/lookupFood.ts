import type { IngredientNutrition } from '../../shared/types/types.ts';
import { foodSearchQuery, matchesFoodDescription } from './foodMatching.js';
import {
    getFoodDetail,
    MealMakerApiError,
    resolveFood,
} from './mealmaker/client.js';
import { mapMealMakerFoodToIngredientNutrition } from './mealmaker/mapper.js';

/** The database answered, and has no such food (not a failed request). */
export class NoFoodMatchError extends Error {
    constructor(name: string) {
        super(`No matching food found for ingredient: "${name}"`);
        this.name = 'NoFoodMatchError';
    }
}

async function lookupWithMealMakerApi(
    name: string,
): Promise<{ nutrition: IngredientNutrition; complete: boolean }> {
    const food = await resolveFood(foodSearchQuery(name));
    // Synonym hits (capsicum -> peppers) fail the token check and can be tiered ambiguous.
    if (
        !food ||
        (food.match.tier !== 'confident' &&
            food.match.tier !== 'probable' &&
            !food.match.matchedVia?.startsWith('synonym:') &&
            !matchesFoodDescription(name, food.description) &&
            !(food.name && matchesFoodDescription(name, food.name)))
    ) {
        throw new NoFoodMatchError(name);
    }
    // Micronutrients only come with the detail record; macros still work without it.
    let complete = true;
    const detail = await getFoodDetail(food.fdcId).catch((error) => {
        console.warn(`Food detail unavailable for "${name}":`, error);
        // Without a record there is nothing more to fetch later.
        complete = error instanceof MealMakerApiError && error.status === 404;
        return undefined;
    });
    return {
        nutrition: mapMealMakerFoodToIngredientNutrition(food, detail),
        complete,
    };
}

// Food data barely changes, while each provider round trip takes about a
// second. Keep recent matches in memory (per server instance) and share
// requests already in flight. Failures are never cached, nor are foods whose
// micronutrients could not be fetched.
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_LIMIT = 500;
const cache = new Map<
    string,
    { savedAt: number; nutrition: Promise<IngredientNutrition> }
>();

export function clearFoodLookupCache() {
    cache.clear();
}

/** Looks up an ingredient's per-100g nutrition with the Nutrition Lab API. */
export function lookupFoodNutrition(
    name: string,
): Promise<IngredientNutrition> {
    const key = name.trim().replace(/\s+/g, ' ').toLowerCase();
    const hit = cache.get(key);
    if (hit && Date.now() - hit.savedAt < CACHE_TTL_MS) {
        // Refresh recency so frequently used foods stay cached.
        cache.delete(key);
        cache.set(key, hit);
        return hit.nutrition;
    }
    const forget = () => {
        if (cache.get(key)?.nutrition === nutrition) cache.delete(key);
    };
    const nutrition = lookupWithMealMakerApi(name).then(
        (result) => {
            if (!result.complete) forget();
            return result.nutrition;
        },
        (error: unknown) => {
            forget();
            throw error;
        },
    );
    cache.delete(key);
    cache.set(key, { savedAt: Date.now(), nutrition });
    if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
    return nutrition;
}
