/** A recipe step as it is edited: its text and its photos. */
export type RecipeStep = { text: string; photos: string[] };

/** Steps from a recipe's `instructions` and `stepPhotos` (aligned by index). */
export function stepsOf(
    instructions: string[],
    stepPhotos?: string[][],
): RecipeStep[] {
    return instructions.map((text, index) => ({
        text,
        photos: stepPhotos?.[index] ?? [],
    }));
}

/**
 * Steps as saved: one line each, trimmed, empty ones dropped, and photos
 * still uploading (local `blob:` previews) left out. `stepPhotos` is
 * aligned with `instructions`, or undefined when no step has a photo.
 */
export function savedSteps(steps: RecipeStep[]): {
    instructions: string[];
    stepPhotos?: string[][];
} {
    const kept = steps
        .map(({ text, photos }) => ({
            text: text.replace(/\s+/g, ' ').trim(),
            photos: photos.filter((url) => !url.startsWith('blob:')),
        }))
        .filter(({ text, photos }) => text || photos.length);
    const instructions = kept.map(({ text }) => text);
    return kept.some(({ photos }) => photos.length)
        ? { instructions, stepPhotos: kept.map(({ photos }) => photos) }
        : { instructions };
}

/** Generated steps may start "Preparation:" or "Cooking:"; the list says so. */
export function stepText(text: string) {
    return text
        .trim()
        .replace(/^(?:prepare|preparation|cook(?:ing)?):\s*/i, '');
}
