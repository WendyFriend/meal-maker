import { useSyncExternalStore } from 'react';
import type { JournalEntry } from '../../shared/types/journal';
import type { IngredientInfo, UserIngredient } from '../../shared/types/types';
import { normalizeIngredientName } from '../utils/Ingredient';
import { savePending } from './pendingSave';

/**
 * What someone not signed in keeps on this device, as Duolingo keeps a
 * guest's progress: their My Diary meals and the foods they starred. Once
 * they sign up or sign in, `moveDeviceData` saves both to the account and
 * clears them here.
 */

const DIARY_KEY = 'meal-maker-device-diary';
const FOODS_KEY = 'meal-maker-device-foods';

function read<T>(key: string): T[] {
    try {
        const stored = localStorage.getItem(key);
        const value: unknown = stored ? JSON.parse(stored) : [];
        return Array.isArray(value) ? (value as T[]) : [];
    } catch {
        return [];
    }
}

function write(key: string, value: unknown[]) {
    try {
        if (value.length) localStorage.setItem(key, JSON.stringify(value));
        else localStorage.removeItem(key);
    } catch {
        // Storage blocked: kept for this visit only.
    }
}

/** The guest's diary, every day's meals in order. */
export const deviceDiary = () => read<JournalEntry>(DIARY_KEY);
export const storeDeviceDiary = (entries: JournalEntry[]) =>
    write(DIARY_KEY, entries);

// The starred foods, kept current for the pages showing them.
let foods: UserIngredient[] = read<UserIngredient>(FOODS_KEY);
const listeners = new Set<() => void>();
function setFoods(next: UserIngredient[]) {
    foods = next;
    write(FOODS_KEY, next);
    for (const listener of listeners) listener();
}

export function useDeviceFoods() {
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => foods,
    );
}

/** Stars a food on this device, replacing one of the same name. */
export async function saveDeviceFood(ingredient: IngredientInfo) {
    const key = normalizeIngredientName(ingredient.name);
    const existing = foods.find(
        ({ name }) => normalizeIngredientName(name) === key,
    );
    const saved: UserIngredient = {
        ...existing,
        ...ingredient,
        ingredientId: existing?.ingredientId ?? `device-${crypto.randomUUID()}`,
    } as UserIngredient;
    setFoods(
        existing
            ? foods.map((food) => (food === existing ? saved : food))
            : [...foods, saved],
    );
}

export async function removeDeviceFood(ingredientId: string) {
    setFoods(foods.filter((food) => food.ingredientId !== ingredientId));
}

export const hasDeviceData = () => deviceDiary().length > 0 || foods.length > 0;

/**
 * Saves the guest's diary and foods to the account just signed in to, then
 * clears them here. What fails stays on the device to try again next time.
 * Returns what to tell them, if anything moved.
 */
let moving: Promise<string | undefined> | undefined;
export function moveDeviceData(): Promise<string | undefined> {
    // Once at a time, so a sign-in noticed twice never saves twice.
    moving ??= move().finally(() => {
        moving = undefined;
    });
    return moving;
}

async function move(): Promise<string | undefined> {
    const meals = deviceDiary();
    const starred = [...foods];
    if (!meals.length && !starred.length) return undefined;
    if (meals.length) {
        await savePending({
            kind: 'meals',
            meals: meals.map((meal) => {
                const input: Partial<typeof meal> = { ...meal };
                delete input.id;
                delete input.planPosition;
                return input as Omit<typeof meal, 'id' | 'planPosition'>;
            }),
        });
        storeDeviceDiary([]);
    }
    for (const food of starred) {
        const ingredient: Partial<UserIngredient> = { ...food };
        delete ingredient.ingredientId;
        await savePending({
            kind: 'ingredient',
            ingredient: ingredient as IngredientInfo,
        });
        setFoods(foods.filter((kept) => kept !== food));
    }
    return meals.length && starred.length
        ? 'Your diary and foods are saved to your account.'
        : meals.length
          ? 'Your diary is saved to your account.'
          : 'Your foods are saved to your account.';
}
