import {
    MICRONUTRIENTS,
    type MicronutrientValues,
} from '../../shared/micronutrients';
import { supabase } from '../lib/supabase';
import type {
    IngredientInfo,
    PhotoSet,
    UserIngredient,
} from '../../shared/types/types';
import { photoColumns, photosOf } from './photoService';

export type UserIngredientRow = {
    id: string;
    user_id: string;
    name: string;
    calories_per_100g: number;
    protein_per_100g: number;
    carbohydrate_per_100g: number;
    fat_per_100g: number;
    sugar_per_100g: number | null;
    saturated_fat_per_100g: number | null;
    fiber_per_100g: number | null;
    preparation_tips?: string[] | null;
    micronutrients?: MicronutrientValues | null;
    nutrition_source?: MicronutrientValues['nutritionSource'] | null;
    serving_weight?: number | null;
    photo_url?: string | null;
    photo_urls?: string[] | null;
    photo_captions?: Record<string, string> | null;
    created_at: string;
    updated_at: string;
};

/** Set only when known, so an edit that never saw them can't clear them. */
function servingPayload({ servingWeight, photoUrl }: IngredientInfo) {
    return {
        ...(servingWeight !== undefined && { serving_weight: servingWeight }),
        ...(photoUrl !== undefined && { photo_url: photoUrl }),
    };
}

function micronutrientPayload(ingredient: IngredientInfo): {
    micronutrients?: Record<string, number>;
} {
    if (!MICRONUTRIENTS.some(({ key }) => Object.hasOwn(ingredient, key)))
        return {};
    return {
        micronutrients: Object.fromEntries(
            MICRONUTRIENTS.flatMap(({ key }) => {
                const value = ingredient[key];
                return typeof value === 'number' &&
                    Number.isFinite(value) &&
                    value >= 0
                    ? [[key, value]]
                    : [];
            }),
        ),
    };
}

function isAmount(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export async function saveUserIngredient(ingredient: IngredientInfo) {
    const { data, error, status } = await supabase
        .from('user_ingredients')
        .insert({
            name: ingredient.name,
            ...micronutrientPayload(ingredient),
            ...servingPayload(ingredient),
            // A food made with photos (Add Food's form) saves them all.
            ...(ingredient.photoUrl && photoColumns(ingredient)),
            nutrition_source: ingredient.nutritionSource ?? null,
            calories_per_100g: ingredient.caloriesPer100g,
            protein_per_100g: ingredient.proteinPer100g,
            carbohydrate_per_100g: ingredient.carbohydratePer100g,
            fat_per_100g: ingredient.fatPer100g,
            sugar_per_100g: ingredient.sugarPer100g ?? null,
            saturated_fat_per_100g: ingredient.saturatedFatPer100g ?? null,
            fiber_per_100g: ingredient.fiberPer100g ?? null,
            ...(ingredient.preparationTips !== undefined
                ? { preparation_tips: ingredient.preparationTips }
                : {}),
        })
        .select()
        .single();

    if (error) {
        throw Object.assign(error, { httpStatus: status });
    }

    return toUserIngredient(data as UserIngredientRow);
}

export async function getUserIngredients() {
    const { data, error } = await supabase
        .from('user_ingredients')
        .select('*')
        .order('name');

    if (error) {
        throw error;
    }

    return (data as UserIngredientRow[]).map(toUserIngredient);
}

export async function updateUserIngredient(
    id: string,
    ingredient: UserIngredient,
) {
    const { data, error } = await supabase
        .from('user_ingredients')
        .update({
            name: ingredient.name,
            ...micronutrientPayload(ingredient),
            ...servingPayload(ingredient),
            nutrition_source: ingredient.nutritionSource ?? null,
            calories_per_100g: ingredient.caloriesPer100g,
            protein_per_100g: ingredient.proteinPer100g,
            carbohydrate_per_100g: ingredient.carbohydratePer100g,
            fat_per_100g: ingredient.fatPer100g,
            sugar_per_100g: ingredient.sugarPer100g ?? null,
            saturated_fat_per_100g: ingredient.saturatedFatPer100g ?? null,
            fiber_per_100g: ingredient.fiberPer100g ?? null,
            ...(ingredient.preparationTips !== undefined
                ? { preparation_tips: ingredient.preparationTips }
                : {}),
            updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

    if (error) {
        throw error;
    }

    return toUserIngredient(data as UserIngredientRow);
}

export async function deleteUserIngredient(ingredient: UserIngredient) {
    const { data, error } = await supabase
        .from('user_ingredients')
        .delete()
        .eq('id', ingredient.ingredientId)
        .select()
        .single();

    if (error) {
        throw error;
    }

    return toUserIngredient(data as UserIngredientRow);
}

export async function deleteUserIngredients(ids: string[]): Promise<string[]> {
    const uniqueIds = [...new Set(ids)];
    if (!uniqueIds.length) return [];
    const { data, error } = await supabase
        .from('user_ingredients')
        .delete()
        .in('id', uniqueIds)
        .select('id');
    if (error) throw error;
    return (data ?? []).map(({ id }) => id as string);
}

/** Saves a saved food's photos and which one is the cover. */
export async function setUserIngredientPhotos(id: string, photos: PhotoSet) {
    const { error } = await supabase
        .from('user_ingredients')
        .update(photoColumns(photos))
        .eq('id', id);
    if (error) throw error;
}

export function toUserIngredient(row: UserIngredientRow): UserIngredient {
    const servingWeight = row.serving_weight ?? undefined;
    // A food saved from a recipe has every value it will ever have; the
    // rest are unknown, never looked up by its name.
    const unavailable = servingWeight
        ? MICRONUTRIENTS.map(({ key }) => key).filter(
              (key) => !isAmount(row.micronutrients?.[key]),
          )
        : [];
    return {
        ingredientId: row.id,
        name: row.name,
        caloriesPer100g: row.calories_per_100g,
        proteinPer100g: row.protein_per_100g,
        carbohydratePer100g: row.carbohydrate_per_100g ?? undefined,
        fatPer100g: row.fat_per_100g ?? undefined,
        sugarPer100g: row.sugar_per_100g ?? undefined,
        saturatedFatPer100g: row.saturated_fat_per_100g ?? undefined,
        fiberPer100g: row.fiber_per_100g ?? undefined,
        preparationTips: row.preparation_tips ?? undefined,
        nutritionSource: row.nutrition_source ?? undefined,
        ...(servingWeight ? { servingWeight } : {}),
        ...photosOf(row),
        ...(unavailable.length
            ? { unavailableMicronutrients: unavailable }
            : {}),
        ...Object.fromEntries(
            MICRONUTRIENTS.flatMap(({ key }) => {
                const value = row.micronutrients?.[key];
                return isAmount(value) ? [[key, value]] : [];
            }),
        ),
    };
}

// To Do: make a function to convert UserIngredient to UserIngredientRow
