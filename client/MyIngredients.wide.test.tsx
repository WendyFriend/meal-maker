import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MyIngredients from './MyIngredients';
import type { UserIngredient } from '../shared/types/types';

const foods: UserIngredient[] = [
    {
        ingredientId: '1',
        name: 'Lentils',
        caloriesPer100g: 116,
        proteinPer100g: 9,
        carbohydratePer100g: 20,
        fatPer100g: 0.4,
    },
    {
        ingredientId: '2',
        name: 'Bread roll',
        caloriesPer100g: 250,
        proteinPer100g: 9,
        carbohydratePer100g: 48,
        fatPer100g: 3,
        servingWeight: 60,
    },
];

function mockWidth(wide: boolean) {
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query === '(min-width: 1024px)' ? wide : false,
        media: query,
        addEventListener() {},
        removeEventListener() {},
    }));
}

function renderFoods() {
    return render(
        <MyIngredients
            ingredients={foods}
            onAdd={vi.fn()}
            onSaveFromDatabase={vi.fn()}
            onOpen={vi.fn()}
            onDeleteMany={vi.fn(async (ids: string[]) => ids)}
        />,
    );
}

afterEach(() => vi.unstubAllGlobals());

describe('My Foods on wide screens', () => {
    it('shows foods as cards under a toolbar, as My Recipes', () => {
        mockWidth(true);
        const { container } = renderFoods();
        expect(container.querySelector('.collection-grid')).not.toBeNull();
        expect(
            container.querySelector(
                '.collection-toolbar .saved-collection-search-field',
            ),
        ).not.toBeNull();
        expect(screen.getByText('2 foods')).toBeInTheDocument();
        expect(screen.getByText('116 kcal')).toBeInTheDocument();
        expect(screen.getByText(/per 100 g$/)).toBeInTheDocument();
        // A food added by servings: one serving's calories.
        expect(screen.getByText('150 kcal')).toBeInTheDocument();
        expect(screen.getByText(/per serving$/)).toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: 'Select foods' }),
        ).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Select Lentils' }));
        expect(
            screen.getByRole('heading', { name: '1 Selected' }),
        ).toBeInTheDocument();
    });

    it('keeps the grouped list on narrower screens', () => {
        mockWidth(false);
        const { container } = renderFoods();
        expect(container.querySelector('.collection-grid')).toBeNull();
        expect(screen.queryByText('116 kcal')).not.toBeInTheDocument();
    });
});
