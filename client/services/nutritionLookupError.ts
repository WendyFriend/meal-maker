import { normalizeIngredientName } from '../utils/Ingredient';

/** A failed nutrition lookup, keeping why: no such food, or try later. */
export class NutritionLookupError extends Error {
    readonly status: number;

    constructor(status: number) {
        super(`Ingredient nutrition lookup failed: ${status}`);
        this.name = 'NutritionLookupError';
        this.status = status;
    }

    /** The database answered, and has no such food: retrying won't help. */
    get noMatch() {
        return this.status === 404;
    }

    /** Too many requests this minute, or briefly down: worth another try. */
    get busy() {
        return this.status === 429 || this.status === 503;
    }
}

export function isNoMatch(error: unknown) {
    return error instanceof NutritionLookupError && error.noMatch;
}

// Names the database has answered it doesn't have, so a row can say so.
const unmatched = new Set<string>();

export function recordMatch(name: string, matched: boolean) {
    const key = normalizeIngredientName(name);
    if (matched) unmatched.delete(key);
    else unmatched.add(key);
}

export function hasNoMatch(name: string) {
    return unmatched.has(normalizeIngredientName(name));
}
