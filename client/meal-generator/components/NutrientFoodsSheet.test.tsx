import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import NutrientFoodsSheet, { FOODS_SHOWN } from './NutrientFoodsSheet';
import { NUTRIENT_FOODS, perServing } from '../../utils/nutrientFoods';
import { AuthContext, type AuthContextValue } from '../../auth/context';
import { mockPickerEnvironment } from '../../test/pickerEnvironment';

vi.mock('../../lib/supabase', () => ({ supabase: { auth: {} } }));

beforeEach(() => mockPickerEnvironment());

function renderIron(targets?: string, overrides?: object) {
    const auth = {
        user: {
            id: 'user',
            user_metadata: {
                nutrient_targets: targets,
                nutrient_target_overrides: overrides,
            },
        },
    } as unknown as AuthContextValue;
    render(
        <AuthContext.Provider value={auth}>
            <NutrientFoodsSheet
                id="ironPer100g"
                amount={4}
                scopeLabel="This day"
                onClose={vi.fn()}
            />
        </AuthContext.Provider>,
    );
    return within(screen.getByRole('dialog'));
}

it('measures against any adult’s recommended intake by default', () => {
    const sheet = renderIron();
    expect(sheet.getByText(/of 18 mg/)).toBeInTheDocument();
    expect(sheet.getByText('22%')).toBeInTheDocument();
});

it('measures against the person’s own target once chosen', () => {
    const sheet = renderIron('male:31-50');
    expect(sheet.getByText(/of 8 mg/)).toBeInTheDocument();
    expect(sheet.getByText('50%')).toBeInTheDocument();
});

it('uses a number the person set for that nutrient', () => {
    const sheet = renderIron('male:31-50', { ironPer100g: 10 });
    expect(sheet.getByText(/of 10 mg/)).toBeInTheDocument();
    expect(sheet.getByText('40%')).toBeInTheDocument();
});

it('shows five foods a group, and the rest on request', () => {
    const sheet = renderIron();
    const plant = within(
        sheet.getByRole('region', { name: 'Plant-based foods' }),
    );
    const all = NUTRIENT_FOODS.ironPer100g.plant;
    expect(plant.getAllByRole('listitem')).toHaveLength(FOODS_SHOWN);
    expect(plant.queryByText(all[FOODS_SHOWN].name)).not.toBeInTheDocument();

    fireEvent.click(
        plant.getByRole('button', {
            name: `Show ${all.length - FOODS_SHOWN} more`,
        }),
    );
    expect(plant.getAllByRole('listitem')).toHaveLength(all.length);
    expect(plant.getByText(all[FOODS_SHOWN].name)).toBeInTheDocument();

    fireEvent.click(plant.getByRole('button', { name: 'Show less' }));
    expect(plant.getAllByRole('listitem')).toHaveLength(FOODS_SHOWN);
});

it('ranks every list by what a serving gives', () => {
    for (const { plant, animal } of Object.values(NUTRIENT_FOODS))
        for (const list of [plant, animal]) {
            const amounts = list.map(perServing);
            expect(amounts).toEqual([...amounts].sort((a, b) => b - a));
            expect(new Set(list.map(({ fdcId }) => fdcId)).size).toBe(
                list.length,
            );
        }
});
