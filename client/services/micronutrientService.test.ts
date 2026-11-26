import { afterEach, expect, it, vi } from 'vitest';
import { MICRONUTRIENTS } from '../../shared/micronutrients';
import {
    BUSY_RETRY_DELAYS_MS,
    getCachedIngredientNutrition,
    getIngredientNutrition,
    needsMicronutrients,
} from './micronutrientService';
import { hasNoMatch } from './nutritionLookupError';

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.localStorage.clear();
});

it('parses the persisted lookup cache once while checking many missing foods', () => {
    window.localStorage.setItem(
        'meal-maker:ingredient-nutrition:v3',
        JSON.stringify({
            'known-rice': {
                savedAt: Date.now(),
                ingredient: { name: 'Known rice', caloriesPer100g: 120 },
            },
        }),
    );
    const parse = vi.spyOn(JSON, 'parse');

    for (let index = 0; index < 20; index += 1)
        expect(
            getCachedIngredientNutrition(`missing-${index}`),
        ).toBeUndefined();
    expect(getCachedIngredientNutrition('known-rice')).toMatchObject({
        caloriesPer100g: 120,
    });
    expect(parse).toHaveBeenCalledOnce();
});

it('shares one cached lookup per name', async () => {
    const fetchMock = vi.fn().mockImplementation(
        async () =>
            new Response(
                JSON.stringify({
                    name: 'Rice',
                    caloriesPer100g: 365,
                    proteinPer100g: 7.1,
                    carbohydratePer100g: 80,
                    fatPer100g: 0.7,
                    ironPer100g: 1,
                }),
            ),
    );
    vi.stubGlobal('fetch', fetchMock);
    await Promise.all([
        getIngredientNutrition('cache-test-rice'),
        getIngredientNutrition(' Cache-test-rice '),
    ]);
    await getIngredientNutrition('cache-test-rice');
    expect(fetchMock).toHaveBeenCalledOnce();
});

it('keeps macro and micronutrient values returned by the lookup', async () => {
    vi.stubGlobal(
        'fetch',
        vi.fn(
            async () =>
                new Response(
                    JSON.stringify({
                        name: 'Pumpkin, raw',
                        caloriesPer100g: 26,
                        proteinPer100g: 1,
                        carbohydratePer100g: 6.5,
                        fatPer100g: 0.1,
                        ironPer100g: 0.8,
                    }),
                ),
        ),
    );

    await expect(
        getIngredientNutrition('full-lookup-pumpkin'),
    ).resolves.toMatchObject({
        name: 'Pumpkin, raw',
        caloriesPer100g: 26,
        carbohydratePer100g: 6.5,
        ironPer100g: 0.8,
    });
});

it('reuses successful nutrient lookups after an app reload', async () => {
    const fetchMock = vi.fn(
        async () =>
            new Response(
                JSON.stringify({
                    name: 'Persisted rice',
                    ironPer100g: 1.2,
                }),
            ),
    );
    vi.stubGlobal('fetch', fetchMock);
    await getIngredientNutrition('persisted-rice');
    expect(getCachedIngredientNutrition('persisted-rice')).toMatchObject({
        ironPer100g: 1.2,
    });

    vi.resetModules();
    const reloaded = await import('./micronutrientService');
    expect(
        reloaded.getCachedIngredientNutrition('persisted-rice'),
    ).toMatchObject({
        ironPer100g: 1.2,
    });
    await reloaded.getIngredientNutrition('persisted-rice');
    expect(fetchMock).toHaveBeenCalledOnce();
});

const allKeys = MICRONUTRIENTS.map(({ key }) => key);

it('asks for a lookup when a micronutrient is missing and not marked unavailable', () => {
    expect(needsMicronutrients({ ironPer100g: 1 })).toBe(true);
});

it('skips the lookup when every missing micronutrient is marked unavailable', () => {
    expect(
        needsMicronutrients({
            ironPer100g: 1,
            unavailableMicronutrients: allKeys.filter(
                (key) => key !== 'ironPer100g',
            ),
        }),
    ).toBe(false);
});

it('still asks for a lookup when only some missing values are marked unavailable', () => {
    expect(
        needsMicronutrients({ unavailableMicronutrients: ['seleniumPer100g'] }),
    ).toBe(true);
});

const reply = (status: number, body: unknown = {}) =>
    new Response(JSON.stringify(body), { status });

it('waits and tries again while Nutrition Lab is busy', async () => {
    vi.useFakeTimers();
    const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(reply(429))
        .mockResolvedValueOnce(reply(503))
        .mockResolvedValue(reply(200, { name: 'Oats', ironPer100g: 4 }));
    vi.stubGlobal('fetch', fetchMock);
    const lookup = getIngredientNutrition('busy-oats');
    await vi.advanceTimersByTimeAsync(BUSY_RETRY_DELAYS_MS[0] - 1);
    expect(fetchMock).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1 + BUSY_RETRY_DELAYS_MS[1]);
    await expect(lookup).resolves.toMatchObject({ ironPer100g: 4 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
});

it('gives up when Nutrition Lab stays busy, without calling it a missing food', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(async () => reply(429));
    vi.stubGlobal('fetch', fetchMock);
    const lookup = expect(
        getIngredientNutrition('always-busy'),
    ).rejects.toMatchObject({ status: 429 });
    await vi.runAllTimersAsync();
    await lookup;
    expect(fetchMock).toHaveBeenCalledTimes(1 + BUSY_RETRY_DELAYS_MS.length);
    expect(hasNoMatch('always-busy')).toBe(false);
});

it('never retries a missing food, or a lookup nobody waits for', async () => {
    const fetchMock = vi.fn(async () => reply(404));
    vi.stubGlobal('fetch', fetchMock);
    await expect(getIngredientNutrition('No-such-food')).rejects.toThrow();
    expect(hasNoMatch('no-such-food')).toBe(true);
    fetchMock.mockImplementation(async () => reply(429));
    await expect(
        getIngredientNutrition('prefetched', { retry: false }),
    ).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('does not keep a food whose micronutrients are missing after a reload', async () => {
    vi.stubGlobal(
        'fetch',
        vi.fn(async () => reply(200, { name: 'Oats', caloriesPer100g: 380 })),
    );
    await getIngredientNutrition('macros-only');
    expect(getCachedIngredientNutrition('macros-only')).toBeDefined();
    vi.resetModules();
    const reloaded = await import('./micronutrientService');
    expect(reloaded.getCachedIngredientNutrition('macros-only')).toBe(
        undefined,
    );
});
