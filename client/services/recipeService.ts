import { supabase } from '../lib/supabase';
import type { Recipe } from '../../shared/types/recipe';
import type { MealIngredient, PhotoSet } from '../../shared/types/types';
import { photoColumns, photosOf } from './photoService';
import { savedSeasonings, seasoningsOf } from '../utils/seasonings';
import type { RecipeNutritionEnrichment } from '../utils/recipeNutrition';

export type RecipeRow = {
    id: string;
    user_id: string;
    recipe_name: string;
    ingredients: MealIngredient[];
    instructions: string[];
    servings?: number | null;
    photo_url?: string | null;
    photo_urls?: string[] | null;
    photo_captions?: Record<string, string> | null;
    notes?: string | null;
    step_photos?: string[][] | null;
    seasonings?: unknown;
    created_at: string;
    updated_at: string;
};

export type RecipeInput = Pick<
    Recipe,
    | 'recipeName'
    | 'ingredients'
    | 'instructions'
    | 'servings'
    | 'photoUrl'
    | 'photoUrls'
    | 'photoCaptions'
    | 'notes'
    | 'stepPhotos'
    | 'seasonings'
>;

/**
 * Notes, step photos and seasonings, only when known: a recipe that never
 * had them doesn't write the columns, and an emptied one clears them.
 */
function stepColumns({ notes, stepPhotos, seasonings }: RecipeInput) {
    return {
        ...(seasonings !== undefined && {
            seasonings: seasonings.length ? savedSeasonings(seasonings) : null,
        }),
        ...(notes !== undefined && { notes: notes.trim() || null }),
        ...(stepPhotos !== undefined && {
            step_photos: stepPhotos.some((photos) => photos.length)
                ? stepPhotos
                : null,
        }),
    };
}

export async function saveRecipe(recipe: RecipeInput) {
    const { data, error } = await supabase
        .from('recipes')
        .insert({
            recipe_name: recipe.recipeName,
            ingredients: recipe.ingredients,
            instructions: recipe.instructions,
            servings: recipe.servings ?? 1,
            ...(recipe.photoUrl && { photo_url: recipe.photoUrl }),
            ...(recipe.photoUrls?.length && { photo_urls: recipe.photoUrls }),
            ...(recipe.photoCaptions && {
                photo_captions: recipe.photoCaptions,
            }),
            ...stepColumns(recipe),
        })
        .select()
        .single();

    if (error) {
        throw error;
    }

    return toRecipe(data as RecipeRow);
}

export async function getRecipes() {
    const { data, error } = await supabase
        .from('recipes')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        throw error;
    }

    return (data as RecipeRow[]).map(toRecipe);
}

/** One of the user's recipes, for its own address; undefined if gone. */
export async function getRecipe(id: string): Promise<Recipe | undefined> {
    const { data, error } = await supabase
        .from('recipes')
        .select('*')
        .eq('id', id)
        .maybeSingle();

    if (error) {
        throw error;
    }

    return data ? toRecipe(data as RecipeRow) : undefined;
}

export async function updateRecipe(
    id: string,
    recipe: Recipe,
): Promise<Recipe> {
    const { data, error } = await supabase
        .from('recipes')
        .update({
            recipe_name: recipe.recipeName,
            ingredients: recipe.ingredients,
            instructions: recipe.instructions,
            servings: recipe.servings ?? 1,
            ...stepColumns(recipe),
            updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select('id')
        .single();

    if (error) {
        throw error;
    }

    return { ...recipe, id: data.id as string };
}

/** Saves a recipe's photos and which one is the cover. */
export async function setRecipePhotos(id: string, photos: PhotoSet) {
    const { error } = await supabase
        .from('recipes')
        .update(photoColumns(photos))
        .eq('id', id);
    if (error) throw error;
}

/** Persist only missing reference nutrients; the database preserves saved values. */
export async function fillRecipeNutrition(
    id: string,
    enrichments: RecipeNutritionEnrichment[],
): Promise<void> {
    if (!enrichments.length) return;
    const { error } = await supabase.rpc('fill_recipe_nutrition', {
        p_recipe_id: id,
        p_enrichments: enrichments,
    });
    if (error) throw error;
}

export async function deleteRecipe(id: string) {
    const { data, error } = await supabase
        .from('recipes')
        .delete()
        .eq('id', id)
        .select()
        .single();

    if (error) {
        throw error;
    }

    return toRecipe(data as RecipeRow);
}

export async function deleteRecipes(ids: string[]): Promise<string[]> {
    const uniqueIds = [...new Set(ids)];
    if (!uniqueIds.length) return [];
    const { data, error } = await supabase
        .from('recipes')
        .delete()
        .in('id', uniqueIds)
        .select('id');
    if (error) throw error;
    return (data ?? []).map(({ id }) => id as string);
}

export function toRecipe(row: RecipeRow): Recipe {
    return {
        id: row.id,
        userId: row.user_id,
        recipeName: row.recipe_name,
        ingredients: row.ingredients,
        instructions: row.instructions,
        servings: row.servings ?? 1,
        ...photosOf(row),
        ...(row.notes && { notes: row.notes }),
        ...(row.step_photos?.some((photos) => photos.length) && {
            stepPhotos: row.step_photos,
        }),
        ...(seasoningsOf(row.seasonings).length && {
            seasonings: seasoningsOf(row.seasonings),
        }),
    };
}
