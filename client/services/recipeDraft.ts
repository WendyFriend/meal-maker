import type { RecipeInput } from './recipeService';

/**
 * Create Recipe's unsaved work, kept on this device for each account as it
 * is typed, so a refresh, a closed tab or leaving the page brings it back
 * (as Notion and Gmail keep drafts). Saving or ✕ clears it.
 */
const keyOf = (userId: string) => `meal-maker:recipe-draft:${userId}`;

export function loadRecipeDraft(userId: string): RecipeInput | undefined {
    try {
        const stored = localStorage.getItem(keyOf(userId));
        if (!stored) return undefined;
        const draft = JSON.parse(stored) as RecipeInput;
        return Array.isArray(draft.ingredients) ? draft : undefined;
    } catch {
        return undefined;
    }
}

/** Keeps the draft, or forgets it once there is nothing in it. */
export function saveRecipeDraft(userId: string, draft: RecipeInput) {
    const empty =
        !draft.recipeName.trim() &&
        !draft.ingredients.length &&
        !draft.instructions.some((step) => step.trim()) &&
        !draft.stepPhotos?.some((photos) => photos.length) &&
        !draft.seasonings?.length &&
        !draft.photoUrl &&
        !draft.photoUrls?.length &&
        (draft.servings ?? 1) === 1;
    try {
        if (empty) localStorage.removeItem(keyOf(userId));
        else localStorage.setItem(keyOf(userId), JSON.stringify(draft));
    } catch {
        // Storage full or blocked: the draft just isn't kept.
    }
}

export function clearRecipeDraft(userId: string) {
    try {
        localStorage.removeItem(keyOf(userId));
    } catch {
        // Nothing to clear.
    }
}
