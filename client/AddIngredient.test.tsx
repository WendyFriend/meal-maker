import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import AddIngredient from './AddIngredient';
import { scanNutritionLabel } from './services/nutritionPhotoService';

vi.mock('./services/nutritionPhotoService', () => ({
    scanNutritionLabel: vi.fn(),
}));
vi.mock('./components/IngredientCamera', () => ({
    default: ({ onContinue }: { onContinue: (photo: string) => void }) => (
        <button
            type="button"
            onClick={() => onContinue('data:image/jpeg;base64,again')}
        >
            Use test photo
        </button>
    ),
}));

vi.mock('./hooks/useMicronutrientLookup', () => ({
    useMicronutrientLookup: () => ({
        data: {},
        loading: false,
        failed: [],
        unmatched: [],
        retry: vi.fn(),
    }),
}));

function setup(existing?: string, fail = false) {
    const onSave = vi.fn(async () => {
        if (fail) throw new Error('offline');
    });
    const onBack = vi.fn();
    render(
        <>
            <button type="reset" form="ingredient-detail-form">
                ✕
            </button>
            <button type="submit" form="ingredient-detail-form">
                ✓
            </button>
            <AddIngredient
                onBack={onBack}
                onSave={onSave}
                findExistingIngredient={() => existing}
                onEditorStateChange={vi.fn()}
            />
        </>,
    );
    return { user: userEvent.setup(), onSave, onBack };
}

async function fillRequired(user: ReturnType<typeof userEvent.setup>) {
    await user.type(
        screen.getByRole('textbox', { name: 'Ingredient name' }),
        'Chickpeas',
    );
    for (const [label, value] of [
        ['Calories', '164'],
        ['Protein', '8.9'],
        ['Total fat', '2.6'],
        ['Carbohydrate', '27.4'],
    ]) {
        await user.type(
            screen.getByRole('spinbutton', { name: `${label} per 100 grams` }),
            value,
        );
    }
}

describe('Add ingredient shared editor', () => {
    it('prefills values found through database search for review', () => {
        render(
            <AddIngredient
                initialIngredient={{
                    name: 'Broccoli',
                    caloriesPer100g: 34,
                    proteinPer100g: 2.8,
                    carbohydratePer100g: 6.6,
                    fatPer100g: 0.4,
                }}
                onBack={vi.fn()}
                onSave={vi.fn()}
                findExistingIngredient={() => undefined}
                onEditorStateChange={vi.fn()}
            />,
        );
        expect(
            screen.getByRole('textbox', { name: 'Ingredient name' }),
        ).toHaveValue('Broccoli');
        expect(
            screen.getByRole('spinbutton', { name: 'Calories per 100 grams' }),
        ).toHaveValue(34);
        expect(
            screen.getByRole('spinbutton', { name: 'Protein per 100 grams' }),
        ).toHaveValue(2.8);
    });

    it('keeps a captured label visible while entering nutrition values', () => {
        render(
            <AddIngredient
                referencePhoto={{
                    src: 'data:image/png;base64,AA==',
                    kind: 'food',
                }}
                onBack={vi.fn()}
                onSave={vi.fn()}
                findExistingIngredient={() => undefined}
                onEditorStateChange={vi.fn()}
            />,
        );
        expect(screen.getByText('Photo reference')).toBeInTheDocument();
        expect(
            screen.getByRole('img', { name: 'Captured ingredient reference' }),
        ).toHaveAttribute('src', 'data:image/png;base64,AA==');
    });

    it('requires name and the four macros while other values remain optional', async () => {
        const { user, onSave, onBack } = setup();
        expect(
            screen.getByRole('textbox', { name: 'Ingredient name' }),
        ).toBeRequired();
        expect(
            screen.getAllByText('*', {
                selector: '.ingredient-required-marker',
            }),
        ).toHaveLength(5);
        for (const label of [
            'Calories',
            'Protein',
            'Total fat',
            'Carbohydrate',
        ]) {
            expect(
                screen.getByRole('rowheader', { name: label }).textContent,
            ).toContain('*');
        }
        for (const label of [
            'Calories',
            'Protein',
            'Total fat',
            'Carbohydrate',
        ]) {
            const input = screen.getByRole('spinbutton', {
                name: `${label} per 100 grams`,
            });
            expect(input).toBeRequired();
            expect(input).toHaveValue(null);
        }
        expect(
            screen.getByRole('spinbutton', {
                name: 'Saturated fat per 100 grams',
            }),
        ).not.toBeRequired();
        expect(
            screen.getByRole('spinbutton', { name: 'Iron per 100 g (mg)' }),
        ).not.toBeRequired();
        await user.click(screen.getByRole('button', { name: 'Save' }));
        expect(onSave).not.toHaveBeenCalled();
        await fillRequired(user);
        await user.click(screen.getByRole('button', { name: 'Save' }));
        expect(onSave).toHaveBeenCalledWith(
            expect.objectContaining({
                name: 'Chickpeas',
                caloriesPer100g: 164,
                proteinPer100g: 8.9,
                fatPer100g: 2.6,
                carbohydratePer100g: 27.4,
                sugarPer100g: undefined,
            }),
        );
        expect(
            await screen.findByRole('status', { name: 'Ingredient saved' }),
        ).toBeInTheDocument();
        await waitFor(() => expect(onBack).toHaveBeenCalledOnce(), {
            timeout: 1500,
        });
    });

    it('saves optional micronutrients through the header tick', async () => {
        const { user, onSave } = setup();
        await fillRequired(user);
        await user.type(
            screen.getByRole('spinbutton', { name: 'Iron per 100 g (mg)' }),
            '2.9',
        );
        await user.click(screen.getByRole('button', { name: '✓' }));
        await waitFor(() =>
            expect(onSave).toHaveBeenCalledWith(
                expect.objectContaining({
                    ironPer100g: 2.9,
                }),
            ),
        );
    });

    it('prevents duplicates and lets the cross cancel without saving', async () => {
        const { user, onSave, onBack } = setup('Chickpeas');
        await fillRequired(user);
        await user.click(screen.getByRole('button', { name: 'Save' }));
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'already in your ingredients',
        );
        expect(onSave).not.toHaveBeenCalled();
        await user.click(screen.getByRole('button', { name: '✕' }));
        expect(onBack).toHaveBeenCalledOnce();
    });

    it('keeps entered values available after a failed save', async () => {
        const { user } = setup(undefined, true);
        await fillRequired(user);
        await user.click(screen.getByRole('button', { name: 'Save' }));
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Could not save',
        );
        expect(
            screen.getByRole('textbox', { name: 'Ingredient name' }),
        ).toHaveValue('Chickpeas');
        expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    });

    it('reads a label photo into the form for review', async () => {
        vi.mocked(scanNutritionLabel).mockResolvedValue({
            nutrition: {
                caloriesPer100g: 54,
                proteinPer100g: 3.3,
                fatPer100g: 1.8,
                calciumPer100g: 120,
            },
            basis: '100mL',
            warnings: [],
        });
        const onSave = vi.fn();
        render(
            <AddIngredient
                referencePhoto={{
                    src: 'data:image/jpeg;base64,label',
                    kind: 'label',
                }}
                onBack={vi.fn()}
                onSave={onSave}
                findExistingIngredient={() => undefined}
                onEditorStateChange={vi.fn()}
            />,
        );
        expect(screen.getByRole('status')).toHaveTextContent('Reading label…');
        expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
        expect(
            document.querySelector('.ingredient-nutrition-numbers'),
        ).toHaveAttribute('inert');
        expect(await screen.findByText('Label Scanned.')).toBeInTheDocument();
        expect(
            document.querySelector('.ingredient-nutrition-numbers'),
        ).not.toHaveAttribute('inert');
        expect(scanNutritionLabel).toHaveBeenCalledOnce();
        expect(scanNutritionLabel).toHaveBeenCalledWith(
            'data:image/jpeg;base64,label',
            undefined,
        );
        expect(
            screen.getByRole('spinbutton', { name: 'Calories per 100 grams' }),
        ).toHaveValue(54);
        expect(
            screen.getByRole('spinbutton', { name: 'Calcium per 100 g (mg)' }),
        ).toHaveValue(120);
        // Unread values stay blank, not zero.
        expect(
            screen.getByRole('spinbutton', {
                name: 'Carbohydrate per 100 grams',
            }),
        ).toHaveValue(null);
        expect(onSave).not.toHaveBeenCalled();
    });

    it('scans a label from the form, keeping the typed name', async () => {
        vi.mocked(scanNutritionLabel).mockRejectedValueOnce(
            new Error('Couldn’t find a nutrition label.'),
        );
        const { user } = setup();
        await user.type(
            screen.getByRole('textbox', { name: 'Ingredient name' }),
            'Oat milk',
        );
        await user.click(
            screen.getByRole('button', { name: 'Scan nutrition label' }),
        );
        await user.click(
            screen.getByRole('button', { name: 'Use test photo' }),
        );
        const alert = await screen.findByRole('alert');
        expect(alert).toHaveTextContent('Couldn’t find a nutrition label.');
        // Try again, or type the numbers instead.
        const panel = alert.closest('.label-scan-failed') as HTMLElement;
        expect(
            within(panel)
                .getAllByRole('button')
                .map((button) => button.textContent),
        ).toEqual(['Scan nutrition label', 'Correct the numbers']);
        expect(scanNutritionLabel).toHaveBeenLastCalledWith(
            'data:image/jpeg;base64,again',
            'Oat milk',
        );
        expect(
            screen.getByRole('button', { name: 'Scan nutrition label' }),
        ).toBeEnabled();
    });
});
