import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MICRONUTRIENTS } from '../../../shared/micronutrients';
import IngredientNutritionContent from './IngredientNutritionContent';
import { IngredientCollectionContext } from '../../ingredients/IngredientCollectionContext';
import type { UserIngredient } from '../../../shared/types/types';

const nutrition = {
    caloriesPer100g: 100,
    proteinPer100g: 10,
    carbohydratePer100g: 10,
    fatPer100g: 2,
    ...Object.fromEntries(MICRONUTRIENTS.map(({ key }) => [key, 0])),
};

afterEach(() => {
    window.localStorage.clear();
    vi.unstubAllGlobals();
});

it('uses an existing food id for the nutrition header without another lookup', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { container } = render(
        <IngredientNutritionContent
            ingredient={{
                ...nutrition,
                name: 'Broccoli',
                // Its fat kinds known too, nothing is looked up.
                monounsaturatedFatPer100g: 0.01,
                nutritionSource: {
                    fdcId: 170379,
                    description: 'Broccoli, raw',
                },
            }}
        />,
    );
    expect(container.querySelector('img')).toHaveAttribute(
        'src',
        'https://mealmaker.brotherk3d.com/api/v1/thumbnails/170379.webp?size=128',
    );
    expect(fetch).not.toHaveBeenCalled();
});

it('shares the food lookup between the header image and nutrition details when a saved ingredient has no source id', async () => {
    const fetch = vi.fn().mockResolvedValue(
        new Response(
            JSON.stringify({
                nutritionSource: {
                    fdcId: 172475,
                    description: 'Tofu, firm',
                },
                ironPer100g: 2,
            }),
        ),
    );
    vi.stubGlobal('fetch', fetch);
    const { container } = render(
        <IngredientNutritionContent
            ingredient={{ ...nutrition, name: 'Firm tofu' }}
        />,
    );
    await waitFor(() =>
        expect(container.querySelector('img')).toHaveAttribute(
            'src',
            'https://mealmaker.brotherk3d.com/api/v1/thumbnails/172475.webp?size=128',
        ),
    );
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe('/api/ingredient-nutrition');
});

it('shows lookup progress and fills unknown ingredient nutrition from Nutrition Lab', async () => {
    let finishLookup!: (response: Response) => void;
    vi.stubGlobal(
        'fetch',
        vi.fn(
            () =>
                new Promise<Response>((resolve) => {
                    finishLookup = resolve;
                }),
        ),
    );
    const onNutritionResolved = vi.fn();
    render(
        <IngredientNutritionContent
            ingredient={{ name: 'Lookup pumpkin' }}
            variant="sheet"
            onNutritionResolved={onNutritionResolved}
        />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(
        'Looking up Lookup pumpkin…',
    );
    finishLookup(
        new Response(
            JSON.stringify({
                name: 'Pumpkin, raw',
                caloriesPer100g: 26,
                proteinPer100g: 1,
                carbohydratePer100g: 6.5,
                fatPer100g: 0.1,
                fiberPer100g: 1.5,
                ironPer100g: 0.8,
                nutritionSource: {
                    fdcId: 168448,
                    description: 'Pumpkin, raw',
                },
            }),
        ),
    );

    expect(
        await screen.findByRole('row', { name: /Calories/ }),
    ).toHaveTextContent('26 kcal');
    expect(
        screen.getByRole('heading', { name: 'Pumpkin, raw' }),
    ).toBeInTheDocument();
    await waitFor(() =>
        expect(onNutritionResolved).toHaveBeenCalledWith(
            expect.objectContaining({
                name: 'Lookup pumpkin',
                caloriesPer100g: 26,
                ironPer100g: 0.8,
            }),
        ),
    );
});

it('does not retry a generated ingredient whose micronutrients are explicitly unavailable', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { container } = render(
        <IngredientNutritionContent
            ingredient={{
                name: 'Unmatched generated ingredient',
                caloriesPer100g: 100,
                proteinPer100g: 5,
                carbohydratePer100g: 15,
                fatPer100g: 2,
                thumbnailSource: 'nutrition-lab',
                unavailableMicronutrients: MICRONUTRIENTS.map(({ key }) => key),
            }}
        />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
});

it('shows a recipe food per serving beside per 100 g, without a food lookup', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { container } = render(
        <IngredientNutritionContent
            variant="sheet"
            servingWeight={150}
            ingredient={{
                ...nutrition,
                ironPer100g: 2,
                name: 'Steamed buns',
            }}
        />,
    );
    const table = screen.getByRole('table', {
        name: 'Nutrition per serving (150 g) and per 100 g',
    });
    expect(table.querySelector('tbody tr')).toHaveTextContent(
        'Calories150 kcal100 kcal',
    );
    expect(screen.getByText('Per serving · % of target')).toBeInTheDocument();
    expect(screen.getByText('3 mg')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
});

it('says when no food matches, with nothing to try again', async () => {
    vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('{}', { status: 404 })),
    );
    render(
        <IngredientNutritionContent
            ingredient={{ name: 'Unmatched food' }}
            variant="sheet"
        />,
    );
    expect(await screen.findAllByText('No matching food found.')).toHaveLength(
        1,
    );
    expect(
        screen.queryByRole('button', { name: 'Try again' }),
    ).not.toBeInTheDocument();
});

it('offers another try when nutrition could not be loaded', async () => {
    const fetch = vi
        .fn()
        .mockResolvedValueOnce(new Response('{}', { status: 502 }))
        .mockResolvedValue(
            new Response(
                JSON.stringify({
                    name: 'Oats',
                    caloriesPer100g: 380,
                    proteinPer100g: 13,
                    carbohydratePer100g: 67,
                    fatPer100g: 7,
                    ironPer100g: 4,
                }),
            ),
        );
    vi.stubGlobal('fetch', fetch);
    render(
        <IngredientNutritionContent
            ingredient={{ name: 'Retry oats' }}
            variant="sheet"
        />,
    );
    expect(
        await screen.findByText(/Nutrition unavailable right now/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('380')).toBeInTheDocument();
    expect(
        screen.queryByText(/Nutrition unavailable right now/),
    ).not.toBeInTheDocument();
});

it('titles a food made in My Foods by its own name, not the database food its name matches', async () => {
    vi.stubGlobal(
        'fetch',
        vi.fn(
            async () =>
                new Response(
                    JSON.stringify({
                        name: 'Rice, brown, long-grain',
                        resolvedName: 'Rice, brown, long-grain',
                        nutritionSource: {
                            fdcId: 169703,
                            description: 'Rice, brown, long-grain',
                        },
                        ironPer100g: 1,
                    }),
                ),
        ),
    );
    const blackRice = {
        caloriesPer100g: 356,
        proteinPer100g: 8.9,
        carbohydratePer100g: 75,
        fatPer100g: 3.3,
        name: 'Black rice',
    };
    // A diary row named like a saved food of the person's own.
    const { unmount } = render(
        <IngredientCollectionContext.Provider
            value={{
                ingredients: [
                    { ...blackRice, ingredientId: 'mine' } as UserIngredient,
                ],
                save: vi.fn(),
            }}
        >
            <IngredientNutritionContent ingredient={blackRice} />
        </IngredientCollectionContext.Provider>,
    );
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    await new Promise((done) => setTimeout(done, 20));
    expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(
        'Black rice',
    );
    unmount();

    // Typed but not saved: the matched food titles the sheet, as before.
    render(
        <IngredientNutritionContent
            ingredient={{ ...blackRice, name: 'Black rice grain' }}
        />,
    );
    await waitFor(() =>
        expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(
            'Rice, brown, long-grain',
        ),
    );
});

it('shows a looked-up food’s fat kinds under its total fat, only when its fat agrees', async () => {
    const fetch = vi.fn().mockResolvedValue(
        new Response(
            JSON.stringify({
                name: 'Avocados, raw, all commercial varieties',
                fatPer100g: 14.66,
                monounsaturatedFatPer100g: 9.799,
                polyunsaturatedFatPer100g: 1.816,
            }),
        ),
    );
    vi.stubGlobal('fetch', fetch);
    const { unmount } = render(
        <IngredientNutritionContent
            ingredient={{ ...nutrition, name: 'Avocado', fatPer100g: 14.7 }}
        />,
    );
    const row = (name: string) =>
        screen.getByRole('rowheader', { name }).closest('tr');
    await waitFor(() =>
        expect(row('Monounsaturated fat')).toHaveTextContent('9.8 g'),
    );
    expect(row('Polyunsaturated fat')).toHaveTextContent('1.8 g');
    unmount();

    // Another food's fat (a label's, say): its fat kinds aren't this one's.
    render(
        <IngredientNutritionContent
            ingredient={{ ...nutrition, name: 'Avocado', fatPer100g: 30 }}
        />,
    );
    expect(row('Monounsaturated fat')).toHaveTextContent('N/A');
});
