import {
    MICRONUTRIENTS,
    type MicronutrientValues,
} from '../../shared/micronutrients';
import type { IngredientInfo } from '../../shared/types/types';
import {
    isNoMatch,
    NutritionLookupError,
    recordMatch,
} from './nutritionLookupError';

export const micronutrientLookupKey = (name: string) =>
    name.trim().toLowerCase();

export function hasMicronutrientValue(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export function needsMicronutrients(ingredient: MicronutrientValues): boolean {
    const unavailable = ingredient.unavailableMicronutrients ?? [];
    return MICRONUTRIENTS.some(
        ({ key }) =>
            !unavailable.includes(key) &&
            !hasMicronutrientValue(ingredient[key]),
    );
}

// Food reference values can be reused across recipes and app restarts.
// v1 keyed entries by meal generator, v2 predates choline and v3 the fat
// kinds; they are dropped once.
const CACHE_KEY = 'meal-maker:ingredient-nutrition:v4';
try {
    for (const old of ['v1', 'v2', 'v3'])
        window.localStorage.removeItem(`meal-maker:ingredient-nutrition:${old}`);
} catch {
    // Storage can be unavailable; there is then nothing to clean up.
}
const CACHE_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const CACHE_LIMIT = 80;
type CachedNutrition = { savedAt: number; ingredient: IngredientInfo };
const resolvedLookups = new Map<string, CachedNutrition>();
const lookups = new Map<string, Promise<IngredientInfo>>();
let storedLookupsRaw: string | null | undefined;
let storedLookups: Record<string, CachedNutrition> = {};

function readStoredLookups(): Record<string, CachedNutrition> {
    try {
        const value = window.localStorage.getItem(CACHE_KEY);
        if (value === storedLookupsRaw) return storedLookups;
        storedLookupsRaw = value;
        if (!value) return (storedLookups = {});
        const parsed: unknown = JSON.parse(value);
        storedLookups =
            parsed && typeof parsed === 'object' && !Array.isArray(parsed)
                ? (parsed as Record<string, CachedNutrition>)
                : {};
        return storedLookups;
    } catch {
        storedLookupsRaw = undefined;
        return (storedLookups = {});
    }
}

function cachedNutrition(key: string): IngredientInfo | undefined {
    const entry = resolvedLookups.get(key) ?? readStoredLookups()[key];
    if (
        !entry ||
        typeof entry.savedAt !== 'number' ||
        Date.now() - entry.savedAt >= CACHE_AGE_MS ||
        typeof entry.ingredient?.name !== 'string'
    ) {
        resolvedLookups.delete(key);
        return undefined;
    }
    resolvedLookups.set(key, entry);
    return entry.ingredient;
}

export function getCachedIngredientNutrition(
    name: string,
): IngredientInfo | undefined {
    return cachedNutrition(micronutrientLookupKey(name));
}

function storeNutrition(key: string, ingredient: IngredientInfo) {
    const entry = { savedAt: Date.now(), ingredient };
    resolvedLookups.set(key, entry);
    if (resolvedLookups.size > CACHE_LIMIT)
        resolvedLookups.delete(resolvedLookups.keys().next().value!);
    // Without any micronutrients their request failed (e.g. rate limited):
    // keep the macros for now, but look again after a reload.
    if (
        !MICRONUTRIENTS.some(({ key }) =>
            hasMicronutrientValue(ingredient[key]),
        )
    )
        return;
    try {
        const stored = readStoredLookups();
        stored[key] = entry;
        const recent = Object.entries(stored)
            .filter(
                ([, value]) =>
                    typeof value?.savedAt === 'number' &&
                    Date.now() - value.savedAt < CACHE_AGE_MS,
            )
            .sort(([, a], [, b]) => a.savedAt - b.savedAt)
            .slice(-CACHE_LIMIT);
        const serialized = JSON.stringify(Object.fromEntries(recent));
        window.localStorage.setItem(CACHE_KEY, serialized);
        storedLookupsRaw = serialized;
        storedLookups = Object.fromEntries(recent);
    } catch {
        // Browsers can disable storage; the in-memory cache still works.
    }
}

// Nutrition Lab limits requests per minute, so a busy answer often clears soon.
export const BUSY_RETRY_DELAYS_MS = [3_000, 10_000];

/**
 * A food's nutrition by name. While Nutrition Lab is busy it waits and tries
 * again (`retry: false` for lookups nobody is waiting for).
 */
export async function getIngredientNutrition(
    name: string,
    { retry = true }: { retry?: boolean } = {},
): Promise<IngredientInfo> {
    for (let attempt = 0; ; attempt += 1) {
        try {
            const nutrition = await requestIngredientNutrition(name);
            recordMatch(name, true);
            return nutrition;
        } catch (error) {
            if (isNoMatch(error)) recordMatch(name, false);
            const delay = BUSY_RETRY_DELAYS_MS[attempt];
            if (
                !retry ||
                delay === undefined ||
                !(error instanceof NutritionLookupError && error.busy)
            )
                throw error;
            await new Promise((resolve) => window.setTimeout(resolve, delay));
        }
    }
}

function requestIngredientNutrition(name: string): Promise<IngredientInfo> {
    const key = micronutrientLookupKey(name);
    const resolved = cachedNutrition(key);
    if (resolved) return Promise.resolve(resolved);
    const cached = lookups.get(key);
    if (cached) return cached;
    const request = fetch('/api/ingredient-nutrition', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name }),
        signal: AbortSignal.timeout(15_000),
    })
        .then(async (response) => {
            if (!response.ok) throw new NutritionLookupError(response.status);
            const data: unknown = await response.json();
            if (!data || typeof data !== 'object')
                throw new Error('Invalid micronutrient response');
            const source = data as IngredientInfo;
            return {
                name:
                    typeof source.name === 'string' && source.name.trim()
                        ? source.name
                        : name,
                caloriesPer100g: source.caloriesPer100g,
                proteinPer100g: source.proteinPer100g,
                carbohydratePer100g: source.carbohydratePer100g,
                fatPer100g: source.fatPer100g,
                sugarPer100g: source.sugarPer100g,
                saturatedFatPer100g: source.saturatedFatPer100g,
                monounsaturatedFatPer100g: source.monounsaturatedFatPer100g,
                polyunsaturatedFatPer100g: source.polyunsaturatedFatPer100g,
                fiberPer100g: source.fiberPer100g,
                ...Object.fromEntries(
                    MICRONUTRIENTS.map(({ key }) => [
                        key,
                        hasMicronutrientValue(source[key])
                            ? source[key]
                            : undefined,
                    ]),
                ),
                nutritionSource: source.nutritionSource,
                unavailableMicronutrients: source.unavailableMicronutrients,
                resolvedName: source.resolvedName,
            };
        })
        .then((ingredient) => {
            storeNutrition(key, ingredient);
            lookups.delete(key);
            return ingredient;
        })
        .catch((error: unknown) => {
            lookups.delete(key);
            throw error;
        });
    if (lookups.size >= 100) lookups.delete(lookups.keys().next().value!);
    lookups.set(key, request);
    return request;
}
