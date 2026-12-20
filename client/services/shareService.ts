import type { Recipe } from '../../shared/types/recipe';
import type { JournalEntry } from '../../shared/types/journal';
import { supabase } from '../lib/supabase';
import { localDayBounds } from '../journal/nutrition';
import { toEntry, type JournalRow } from './journalService';
import { toRecipe, type RecipeRow } from './recipeService';
import type { GuestMealDraft } from '../auth/useGuestAccess';

/**
 * A meal made on Create, with what made it: its ingredients, their
 * nutrition, the goals and preferences (Create's whole state).
 */
export type SharedMeal = GuestMealDraft & {
    meal: NonNullable<GuestMealDraft['meal']>;
};

/** What a link shows: one recipe, one day of My Diary, or a Create meal. */
export type ShareTarget =
    { recipeId: string } | { day: string } | { meal: SharedMeal };

export type Shared =
    | { kind: 'recipe'; recipe: Recipe }
    | { kind: 'day'; day: string; entries: JournalEntry[] }
    | { kind: 'meal'; meal: SharedMeal };

/** Where a share opens (the public page, no account needed). */
export const SHARE_PATH = '/s/';
/** Where a shared Create meal opens: Create itself, filled in. */
export const MEAL_SHARE_PATH = '/m/';

export function shareIdFromPath(pathname: string) {
    const match = /^\/s\/([0-9a-f-]{36})\/?$/i.exec(pathname);
    return match?.[1];
}

export function mealShareIdFromPath(pathname: string) {
    const match = /^\/m\/([0-9a-f-]{36})\/?$/i.exec(pathname);
    return match?.[1];
}

/** This session's links, so sharing the same thing again reuses one. */
const links = new Map<string, { url: string; saved: Promise<void> }>();

/**
 * A link for the target, ready at once: the id is made here, so the share
 * sheet can open inside the tap (iOS needs that) while `saved` stores it.
 */
export function shareLink(target: ShareTarget) {
    // A meal is a snapshot: the same meal again reuses its link, a
    // changed one gets a new link.
    const key =
        'recipeId' in target
            ? `recipe:${target.recipeId}`
            : 'day' in target
              ? `day:${target.day}`
              : `meal:${JSON.stringify(target.meal)}`;
    const existing = links.get(key);
    if (existing) return existing;
    const id = crypto.randomUUID();
    const row: Record<string, unknown> = { id };
    if ('recipeId' in target) row.recipe_id = target.recipeId;
    else if ('meal' in target) row.meal = target.meal;
    else {
        const { start, end } = localDayBounds(target.day);
        Object.assign(row, { day: target.day, day_start: start, day_end: end });
    }
    const saved = (async () => {
        const { error } = await supabase.from('shares').insert(row);
        if (error) {
            // Not saved: the next try makes a new link.
            links.delete(key);
            throw error;
        }
    })();
    const path = 'meal' in target ? MEAL_SHARE_PATH : SHARE_PATH;
    const link = { url: `${window.location.origin}${path}${id}`, saved };
    links.set(key, link);
    return link;
}

/** A shared recipe, day or meal, or null when the link is unknown or gone. */
export async function getShared(id: string): Promise<Shared | null> {
    const { data, error } = await supabase.rpc('get_share', {
        p_share_id: id,
    });
    if (error) throw error;
    if (!data) return null;
    const shared = data as
        | { kind: 'recipe'; recipe: Omit<RecipeRow, 'user_id'> | null }
        | { kind: 'day'; day: string; entries: JournalRow[] }
        | { kind: 'meal'; meal: SharedMeal };
    if (shared.kind === 'meal')
        return Array.isArray(shared.meal?.meal?.ingredients)
            ? {
                  kind: 'meal',
                  meal: {
                      ...shared.meal,
                      ingredients: shared.meal.ingredients ?? [],
                      ingredientNutrition:
                          shared.meal.ingredientNutrition ?? [],
                  },
              }
            : null;
    if (shared.kind === 'recipe')
        return shared.recipe
            ? {
                  kind: 'recipe',
                  recipe: toRecipe({ ...shared.recipe, user_id: '' }),
              }
            : null;
    return {
        kind: 'day',
        day: shared.day,
        entries: shared.entries.map(toEntry),
    };
}
