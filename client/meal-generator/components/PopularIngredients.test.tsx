import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { UserIngredient } from '../../../shared/types/types';
import PopularIngredients from './PopularIngredients';

function renderPicker(
    ingredients: string[] = [],
    savedIngredients: UserIngredient[] = [],
) {
    const onAdd = vi.fn();
    const onRemove = vi.fn();
    render(
        <PopularIngredients
            ingredients={ingredients}
            savedIngredients={savedIngredients}
            onAdd={onAdd}
            onRemove={onRemove}
        />,
    );
    return { onAdd, onRemove };
}

describe('PopularIngredients', () => {
    it('adds a tile with curated nutrition when there is some', async () => {
        const { onAdd } = renderPicker();

        await userEvent.click(screen.getByRole('button', { name: 'Tomato' }));
        expect(onAdd).toHaveBeenCalledWith(
            'Tomato',
            expect.objectContaining({ caloriesPer100g: 18 }),
        );
        await userEvent.click(screen.getByRole('button', { name: 'Eggs' }));
        expect(onAdd).toHaveBeenLastCalledWith('Eggs', undefined);
    });

    it('ticks added foods in place, and a tap takes them out', async () => {
        const { onAdd, onRemove } = renderPicker(['spinach', 'Eggs']);

        const spinach = screen.getByRole('button', { name: 'Spinach' });
        expect(spinach).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', { name: 'Tofu' })).toHaveAttribute(
            'aria-pressed',
            'false',
        );
        expect(
            screen.queryByRole('button', { name: 'Lemon' }),
        ).not.toBeInTheDocument();
        await userEvent.click(spinach);
        expect(onRemove).toHaveBeenCalledWith('spinach');
        expect(onAdd).not.toHaveBeenCalled();
    });

    it('shows My Foods and the food groups as shelves', async () => {
        renderPicker(
            [],
            [
                {
                    ingredientId: 'a',
                    name: 'Sourdough',
                    nutritionSource: { fdcId: 1, description: 'Bread' },
                } as UserIngredient,
            ],
        );

        await userEvent.click(screen.getByRole('button', { name: 'My Foods' }));
        expect(
            screen.getByRole('button', { name: 'Sourdough' }),
        ).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Grains' }));
        expect(
            screen.getByRole('button', { name: 'Pasta' }),
        ).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Grains' })).toHaveAttribute(
            'aria-pressed',
            'true',
        );
    });

    it('says where saved foods come from when there are none', async () => {
        renderPicker();

        await userEvent.click(screen.getByRole('button', { name: 'My Foods' }));
        expect(
            screen.getByText('Foods you save to My Foods appear here.'),
        ).toBeInTheDocument();
    });
});
