import { beforeEach, expect, it, vi } from 'vitest';
import { localDayBounds } from '../journal/nutrition';
import { getShared, shareIdFromPath, shareLink } from './shareService';

const db = vi.hoisted(() => ({ from: vi.fn(), insert: vi.fn(), rpc: vi.fn() }));
vi.mock('../lib/supabase', () => ({ supabase: db }));

beforeEach(() => {
    vi.clearAllMocks();
    db.from.mockReturnValue({ insert: db.insert });
    db.insert.mockResolvedValue({ error: null });
});

it('reads a share id only from a share address', () => {
    const id = '0b6f4a2e-4f43-4c8e-9a54-1d2b3c4d5e6f';
    expect(shareIdFromPath(`/s/${id}`)).toBe(id);
    expect(shareIdFromPath(`/s/${id}/`)).toBe(id);
    expect(shareIdFromPath('/s/not-an-id')).toBeUndefined();
    expect(shareIdFromPath('/my-recipes')).toBeUndefined();
});

it('makes a link at once and saves it, reusing it for the same thing', async () => {
    const link = shareLink({ recipeId: 'recipe-1' });
    expect(link.url).toMatch(
        new RegExp(`^${window.location.origin}/s/[0-9a-f-]{36}$`),
    );
    await link.saved;
    expect(db.from).toHaveBeenCalledWith('shares');
    expect(db.insert).toHaveBeenCalledWith({
        id: link.url.split('/s/')[1],
        recipe_id: 'recipe-1',
    });
    expect(shareLink({ recipeId: 'recipe-1' })).toBe(link);
    expect(db.insert).toHaveBeenCalledOnce();
});

it('shares a day by its local-day bounds, and retries a failed save anew', async () => {
    db.insert.mockResolvedValueOnce({ error: new Error('offline') });
    const failed = shareLink({ day: '2026-11-27' });
    await expect(failed.saved).rejects.toThrow('offline');

    const link = shareLink({ day: '2026-11-27' });
    expect(link).not.toBe(failed);
    await link.saved;
    const { start, end } = localDayBounds('2026-11-27');
    expect(db.insert).toHaveBeenLastCalledWith({
        id: link.url.split('/s/')[1],
        day: '2026-11-27',
        day_start: start,
        day_end: end,
    });
});

it('reads a shared recipe or day, and nothing for an unknown link', async () => {
    db.rpc.mockResolvedValueOnce({
        data: {
            kind: 'recipe',
            recipe: {
                id: 'recipe-1',
                recipe_name: 'Friday lentils',
                ingredients: [],
                instructions: ['Simmer.'],
                servings: 2,
                seasonings: ['Salt'],
                created_at: '',
                updated_at: '',
            },
        },
        error: null,
    });
    expect(await getShared('share-1')).toEqual({
        kind: 'recipe',
        recipe: expect.objectContaining({
            recipeName: 'Friday lentils',
            servings: 2,
            seasonings: [{ name: 'Salt' }],
        }),
    });
    expect(db.rpc).toHaveBeenCalledWith('get_share', {
        p_share_id: 'share-1',
    });

    db.rpc.mockResolvedValueOnce({
        data: {
            kind: 'day',
            day: '2026-11-27',
            entries: [
                {
                    id: 'entry-1',
                    eaten_at: '2026-11-27T00:00:00Z',
                    meal_name: 'Breakfast',
                    ingredients: [],
                    plan_position: 1,
                },
            ],
        },
        error: null,
    });
    expect(await getShared('share-2')).toEqual({
        kind: 'day',
        day: '2026-11-27',
        entries: [
            {
                id: 'entry-1',
                eatenAt: '2026-11-27T00:00:00Z',
                mealName: 'Breakfast',
                ingredients: [],
                planPosition: 1,
            },
        ],
    });

    db.rpc.mockResolvedValueOnce({ data: null, error: null });
    expect(await getShared('gone')).toBeNull();
});
