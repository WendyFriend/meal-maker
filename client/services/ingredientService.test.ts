import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    saveUserIngredient,
    updateUserIngredient,
    type UserIngredientRow,
} from './ingredientService';
import type { UserIngredient } from '../../shared/types/types';

const db = vi.hoisted(() => ({
    insert: vi.fn(),
    update: vi.fn(),
    eq: vi.fn(),
    select: vi.fn(),
    single: vi.fn(),
}));
vi.mock('../lib/supabase', () => ({ supabase: { from: () => db } }));

const ingredient: UserIngredient = {
    ingredientId: 'tofu',
    name: 'Tofu',
    caloriesPer100g: 130,
    proteinPer100g: 15,
    fatPer100g: 4,
    carbohydratePer100g: 5.6,
};
const row: UserIngredientRow = {
    id: 'tofu',
    user_id: 'user',
    name: 'Tofu',
    calories_per_100g: 130,
    protein_per_100g: 15,
    fat_per_100g: 4,
    carbohydrate_per_100g: 5.6,
    sugar_per_100g: null,
    saturated_fat_per_100g: null,
    fiber_per_100g: null,
    created_at: '',
    updated_at: '',
};

beforeEach(() => {
    vi.clearAllMocks();
    db.insert.mockReturnValue(db);
    db.update.mockReturnValue(db);
    db.eq.mockReturnValue(db);
    db.select.mockReturnValue(db);
});

describe('saved ingredient micronutrients', () => {
    it('persists the matched food source for thumbnail rendering', async () => {
        const nutritionSource = {
            fdcId: 170379,
            description: 'Broccoli, raw',
        };
        db.single.mockResolvedValue({
            data: { ...row, nutrition_source: nutritionSource },
            error: null,
        });

        const saved = await saveUserIngredient({
            ...ingredient,
            nutritionSource,
        });

        expect(db.insert).toHaveBeenCalledWith(
            expect.objectContaining({ nutrition_source: nutritionSource }),
        );
        expect(saved.nutritionSource).toEqual(nutritionSource);

        const edited = await updateUserIngredient('tofu', {
            ...ingredient,
            nutritionSource,
        });
        expect(db.update).toHaveBeenCalledWith(
            expect.objectContaining({ nutrition_source: nutritionSource }),
        );
        expect(edited.nutritionSource).toEqual(nutritionSource);
    });

    it('writes edited values and reads them back, including genuine zeros', async () => {
        const micronutrients = { ironPer100g: 9, vitaminB12Per100g: 0 };
        db.single.mockResolvedValue({
            data: { ...row, micronutrients },
            error: null,
        });
        const saved = await updateUserIngredient('tofu', {
            ...ingredient,
            ...micronutrients,
        });
        expect(db.update).toHaveBeenCalledWith(
            expect.objectContaining({ micronutrients }),
        );
        expect(saved).toMatchObject(micronutrients);
        expect(saved.calciumPer100g).toBeUndefined();
    });

    it('removes cleared overrides without storing zero for missing values', async () => {
        db.single.mockResolvedValue({
            data: { ...row, micronutrients: {} },
            error: null,
        });
        const saved = await updateUserIngredient('tofu', {
            ...ingredient,
            ironPer100g: undefined,
        });
        expect(db.update).toHaveBeenCalledWith(
            expect.objectContaining({ micronutrients: {} }),
        );
        expect(saved.ironPer100g).toBeUndefined();
    });

    it('leaves micronutrients untouched when only existing macro fields are supplied', async () => {
        db.single.mockResolvedValue({ data: row, error: null });
        await updateUserIngredient('tofu', ingredient);
        expect(db.update.mock.calls[0][0]).not.toHaveProperty('micronutrients');
    });
});

it('keeps a serving size, and marks a served food’s missing values unavailable', async () => {
    db.single.mockResolvedValue({
        data: {
            ...row,
            serving_weight: 143,
            micronutrients: { ironPer100g: 1 },
        },
        error: null,
    });
    const saved = await saveUserIngredient({
        ...ingredient,
        servingWeight: 143,
    });
    expect(db.insert).toHaveBeenCalledWith(
        expect.objectContaining({ serving_weight: 143 }),
    );
    expect(saved.servingWeight).toBe(143);
    expect(saved.unavailableMicronutrients).toContain('calciumPer100g');
    expect(saved.unavailableMicronutrients).not.toContain('ironPer100g');

    // An edit that never saw the serving size doesn't clear it.
    await updateUserIngredient('tofu', ingredient);
    expect(db.update.mock.calls[0][0]).not.toHaveProperty('serving_weight');
});

it('keeps a saved food’s photo, and never clears it from an edit that never saw it', async () => {
    db.single.mockResolvedValue({
        data: { ...row, photo_url: 'https://photos/bun.jpg' },
        error: null,
    });
    const saved = await saveUserIngredient({
        ...ingredient,
        photoUrl: 'https://photos/bun.jpg',
    });
    expect(db.insert).toHaveBeenCalledWith(
        expect.objectContaining({ photo_url: 'https://photos/bun.jpg' }),
    );
    expect(saved.photoUrl).toBe('https://photos/bun.jpg');

    await updateUserIngredient('tofu', ingredient);
    expect(db.update.mock.calls.at(-1)?.[0]).not.toHaveProperty('photo_url');
});
