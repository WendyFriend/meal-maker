import { render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { MealIngredient } from '../../../shared/types/types';
import MealFats from './MealFats';

afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
});

const food = (
    name: string,
    weight: number,
    fatPer100g: number,
    saturatedFatPer100g: number,
): MealIngredient => ({
    name,
    weight,
    caloriesPer100g: 200,
    proteinPer100g: 5,
    carbohydratePer100g: 10,
    fatPer100g,
    saturatedFatPer100g,
});

it('splits a meal’s fat by kind, with the foods behind each and saturated fat against 10% of calories', async () => {
    const lookups: Record<string, object> = {
        avocado: {
            fatPer100g: 14.66,
            monounsaturatedFatPer100g: 9.8,
            polyunsaturatedFatPer100g: 1.8,
        },
        // Another food than the one eaten (its fat differs): not counted.
        'house dressing': {
            fatPer100g: 60,
            monounsaturatedFatPer100g: 40,
            polyunsaturatedFatPer100g: 10,
        },
    };
    vi.stubGlobal(
        'fetch',
        vi.fn(async (_url: string, init: RequestInit) => {
            const { name } = JSON.parse(String(init.body)) as { name: string };
            return new Response(JSON.stringify({ name, ...lookups[name] }));
        }),
    );
    render(
        <MealFats
            scope="meal"
            ingredients={[
                food('Avocado', 100, 14.66, 2.1),
                food('House dressing', 20, 30, 5),
            ]}
        />,
    );
    const card = screen.getByRole('region', { name: 'Fats in this meal' });
    expect(within(card).getByText('Total fat')).toHaveTextContent('20.7 g');
    const row = (name: string) =>
        within(card)
            .getByText(name, { selector: '.meal-fats-name' })
            .closest('li')!;
    expect(row('Saturated fat')).toHaveTextContent('3.1 g');
    // 3.1 g × 9 kcal of 240 kcal.
    expect(row('Saturated fat')).toHaveTextContent(
        '12% of calories · under 10% is advised',
    );
    await waitFor(() =>
        expect(row('Monounsaturated fat')).toHaveTextContent('9.8 g'),
    );
    expect(row('Polyunsaturated fat')).toHaveTextContent('1.8 g');
});
