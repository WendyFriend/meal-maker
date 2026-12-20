import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MICRONUTRIENTS } from '../../../shared/micronutrients';
import { mockPickerEnvironment } from '../../test/pickerEnvironment';
import IngredientNutritionSheet from './IngredientNutritionSheet';

afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
});

it('keeps a looked-up food’s fat kinds once the sheet takes in its nutrition', async () => {
    mockPickerEnvironment();
    vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
            new Response(
                JSON.stringify({
                    name: 'avocado',
                    caloriesPer100g: 160,
                    proteinPer100g: 2,
                    carbohydratePer100g: 8.53,
                    fatPer100g: 14.66,
                    monounsaturatedFatPer100g: 9.799,
                    polyunsaturatedFatPer100g: 1.816,
                    // Every vitamin and mineral, so nothing more is looked up.
                    ...Object.fromEntries(
                        MICRONUTRIENTS.map(({ key }) => [key, 1]),
                    ),
                    magnesiumPer100g: 29,
                    nutritionSource: {
                        fdcId: 171705,
                        description: 'Avocados, raw, all commercial varieties',
                    },
                }),
            ),
        ),
    );
    render(
        <IngredientNutritionSheet
            ingredient={{
                name: 'Avocado',
                caloriesPer100g: 160,
                proteinPer100g: 2,
                carbohydratePer100g: 8.53,
                fatPer100g: 14.66,
                nutritionSource: {
                    fdcId: 171705,
                    description: 'Avocados, raw, all commercial varieties',
                },
            }}
            onClose={() => {}}
            onStarAuthRequired={() => true}
        />,
    );
    const row = (name: string) =>
        screen.getByRole('rowheader', { name }).closest('tr');
    await screen.findByText('29 mg');
    // The sheet has replaced the food with its resolved nutrition by now.
    await new Promise((resolve) => setTimeout(resolve, 50));
    await waitFor(() =>
        expect(row('Monounsaturated fat')).toHaveTextContent('9.8 g'),
    );
    expect(row('Polyunsaturated fat')).toHaveTextContent('1.8 g');
});
