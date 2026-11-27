import type { Recipe } from '../../shared/types/recipe';
import type { JournalEntry } from '../../shared/types/journal';
import { supabase } from '../lib/supabase';
import { localDayBounds } from '../journal/nutrition';
import { toEntry, type JournalRow } from './journalService';
import { toRecipe, type RecipeRow } from './recipeService';

/** What a link shows: one recipe, or one day of My Diary. */
export type ShareTarget = { recipeId: string } | { day: string };

export type Shared =
    | { kind: 'recipe'; recipe: Recipe }
    | { kind: 'day'; day: string; entries: JournalEntry[] };

/** Where a share opens (the public page, no account needed). */
export const SHARE_PATH = '/s/';

export function shareIdFromPath(pathname: string) {
    const match = /^\/s\/([0-9a-f-]{36})\/?$/i.exec(pathname);
    return match?.[1];
}

/** This session's links, so sharing the same thing again reuses one. */
const links = new Map<string, { url: string; saved: Promise<void> }>();

/**
 * A link for the target, ready at once: the id is made here, so the share
 * sheet can open inside the tap (iOS needs that) while `saved` stores it.
 */
export function shareLink(target: ShareTarget) {
    const key =
        'recipeId' in target
            ? `recipe:${target.recipeId}`
            : `day:${target.day}`;
    const existing = links.get(key);
    if (existing) return existing;
    const id = crypto.randomUUID();
    const row: Record<string, string> = { id };
    if ('recipeId' in target) row.recipe_id = target.recipeId;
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
    const link = { url: `${window.location.origin}${SHARE_PATH}${id}`, saved };
    links.set(key, link);
    return link;
}

/** A shared recipe or day, or null when the link is unknown or gone. */
export async function getShared(id: string): Promise<Shared | null> {
    const { data, error } = await supabase.rpc('get_share', {
        p_share_id: id,
    });
    if (error) throw error;
    if (!data) return null;
    const shared = data as
        | { kind: 'recipe'; recipe: Omit<RecipeRow, 'user_id'> | null }
        | { kind: 'day'; day: string; entries: JournalRow[] };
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
