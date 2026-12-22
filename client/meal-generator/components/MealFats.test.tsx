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

it('shows a meal’s fat and saturated fat against its daily limit, with no lookups', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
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
    const row = within(card)
        .getByText('Saturated fat', { selector: '.meal-fats-name' })
        .closest('li')!;
    expect(row).toHaveTextContent('3.1 g');
    // 3.1 g of the 20 g daily limit.
    expect(row).toHaveTextContent('16%');
    expect(row).toHaveTextContent('Daily limit 20 g');
    expect(within(card).queryByText(/unsaturated/)).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
});

it('looks up a food’s missing saturated fat, counted only when its fat agrees', async () => {
    const lookups: Record<string, object> = {
        oats: { fatPer100g: 6.52, saturatedFatPer100g: 1.1 },
        // Another food than the one eaten: its fat differs.
        dressing: { fatPer100g: 60, saturatedFatPer100g: 9 },
    };
    vi.stubGlobal(
        'fetch',
        vi.fn(async (_url: string, init: RequestInit) => {
            const { name } = JSON.parse(String(init.body)) as { name: string };
            return new Response(JSON.stringify({ name, ...lookups[name] }));
        }),
    );
    const missing = (ingredient: MealIngredient) => ({
        ...ingredient,
        saturatedFatPer100g: undefined,
    });
    render(
        <MealFats
            scope="meal"
            ingredients={[
                missing(food('Oats', 100, 6.5, 0)),
                missing(food('Dressing', 10, 30, 0)),
            ]}
        />,
    );
    const row = screen
        .getByText('Saturated fat', { selector: '.meal-fats-name' })
        .closest('li')!;
    await waitFor(() => expect(row).toHaveTextContent('1.1 g'));
});

it('names the daily limit under saturated fat, in the accent once over', () => {
    vi.stubGlobal('fetch', vi.fn());
    render(
        <MealFats scope="day" ingredients={[food('Cheese', 150, 33, 19)]} />,
    );
    expect(screen.getByText('Daily limit 20 g')).toHaveAttribute(
        'data-over',
        'true',
    );
});
