import { fixMenuOption } from './test/fixMenu';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import CreateRecipe from './CreateRecipe';
import { mockPickerEnvironment } from './test/pickerEnvironment';
import * as micronutrientService from './services/micronutrientService';

beforeEach(() => mockPickerEnvironment(true));
afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

vi.mock('./hooks/useMicronutrientLookup', () => ({
    useMicronutrientLookup: () => ({
        data: {},
        loading: false,
        failed: [],
        unmatched: [],
        retry: vi.fn(),
    }),
}));

it('adds editable ingredient rows, previews nutrition, and saves from the two-tab form', async () => {
    const user = userEvent.setup();
    const save = vi.fn().mockResolvedValue(undefined);
    render(
        <CreateRecipe
            savedIngredients={[
                {
                    ingredientId: 'tofu-1',
                    name: 'Tofu',
                    caloriesPer100g: 130,
                    proteinPer100g: 15,
                    carbohydratePer100g: 5,
                    fatPer100g: 4,
                    fiberPer100g: 1,
                },
            ]}
            onSave={save}
        />,
    );

    expect(
        screen.getByRole('button', { name: /add recipe photo/i }),
    ).toBeInTheDocument();
    // Same layout as Recipe Detail: overview above the section tabs.
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        'Ingredients',
        'Key Nutrients',
        'Steps',
    ]);
    expect(screen.getByRole('tab', { name: 'Ingredients' })).toHaveAttribute(
        'aria-selected',
        'true',
    );
    const overview = screen.getByRole('region', { name: 'Nutrition overview' });
    expect(
        overview.compareDocumentPosition(screen.getByRole('tablist')) &
            Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
        screen.queryByRole('group', { name: 'Meal nutrition summary' }),
    ).not.toBeInTheDocument();
    // As on My Diary: the name field is ready (not focused, so the recipe's
    // name comes first), and the ＋ waits until it is used.
    const row = screen.getByRole('combobox', { name: 'Ingredient 1' });
    expect(row).not.toHaveFocus();
    expect(
        screen.queryByRole('button', { name: 'Add ingredient' }),
    ).not.toBeInTheDocument();

    await user.type(
        screen.getByRole('textbox', { name: 'Recipe name' }),
        'Tofu bowl',
    );
    await user.type(row, 'To');
    const suggestions = screen.getByRole('listbox');
    expect(suggestions).not.toHaveTextContent(/Saved|Suggested|Custom/);
    await user.click(
        within(suggestions).getByRole('option', { name: 'Tofu, saved' }),
    );
    const ingredientName = screen.getByRole('button', {
        name: 'Open Tofu nutrition',
    });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.queryByText(/Nutrition per 100 g/)).not.toBeInTheDocument();
    await user.click(ingredientName);
    expect(
        screen.getByRole('dialog', { name: 'Ingredient nutrition' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close sheet' }));
    await waitFor(() =>
        expect(
            screen.queryByRole('dialog', { name: 'Ingredient nutrition' }),
        ).not.toBeInTheDocument(),
    );
    const weight = screen.getByRole('spinbutton', {
        name: 'Tofu weight in grams',
    });
    await user.clear(weight);
    await user.type(weight, '150');
    expect(
        within(
            screen.getByRole('region', { name: 'Nutrition overview' }),
        ).getByText('195'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Steps' }));
    await user.type(
        screen.getByRole('textbox', { name: 'New step' }),
        'Cook the tofu.{Enter}Serve.',
    );
    fireEvent.submit(document.getElementById('create-recipe-form')!);

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save).toHaveBeenCalledWith({
        recipeName: 'Tofu bowl',
        ingredients: [
            expect.objectContaining({
                name: 'Tofu',
                weight: 150,
                caloriesPer100g: 130,
                proteinPer100g: 15,
                carbohydratePer100g: 5,
                fatPer100g: 4,
                fiberPer100g: 1,
            }),
        ],
        instructions: ['Cook the tofu.', 'Serve.'],
        servings: 1,
    });
});

it('saves a recipe without instructions', async () => {
    const user = userEvent.setup();
    const save = vi.fn().mockResolvedValue(undefined);
    render(
        <CreateRecipe
            savedIngredients={[
                {
                    ingredientId: 'tofu-1',
                    name: 'Tofu',
                    caloriesPer100g: 130,
                    proteinPer100g: 15,
                    carbohydratePer100g: 5,
                    fatPer100g: 4,
                },
            ]}
            onSave={save}
        />,
    );

    await user.type(
        screen.getByRole('textbox', { name: 'Recipe name' }),
        'Tofu bowl',
    );
    await user.type(
        screen.getByRole('combobox', { name: 'Ingredient 1' }),
        'Tofu{Enter}',
    );
    fireEvent.submit(document.getElementById('create-recipe-form')!);

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
            recipeName: 'Tofu bowl',
            instructions: [],
        }),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it.each(['create', 'edit'])(
    'selects Nutrition Lab food and carries its nutrition into %s mode',
    async (mode) => {
        const search = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                results: [
                    {
                        fdcId: 992345,
                        name: 'Purple yam, cooked',
                        description: 'Boiled root',
                        per100g: {
                            kcal: 120,
                            proteinG: 2,
                            carbsG: 27,
                            fatG: 0.1,
                        },
                    },
                ],
            }),
        });
        vi.stubGlobal('fetch', search);
        const user = userEvent.setup();
        render(
            <CreateRecipe
                savedIngredients={[]}
                onSave={vi.fn()}
                initialRecipe={
                    mode === 'edit'
                        ? {
                              recipeName: 'Yam bowl',
                              ingredients: [],
                              instructions: [],
                          }
                        : undefined
                }
            />,
        );

        await user.type(
            screen.getByRole('combobox', { name: 'Ingredient 1' }),
            'purple yam',
        );
        const option = await screen.findByRole('option', {
            name: 'Purple yam, cooked',
        });
        const manual = screen.getByRole('option', {
            name: 'Enter purple yam manually',
        });
        expect(screen.getAllByRole('option')[0]).toBe(manual);
        expect(manual).toHaveTextContent('+ purple yam');
        expect(manual).toHaveTextContent('↵');
        expect(manual).toHaveAttribute('aria-selected', 'true');
        expect(option).not.toHaveTextContent('Boiled root');
        await user.click(option);
        expect(
            screen.getByRole('button', {
                name: 'Open Purple yam, cooked nutrition',
            }),
        ).toBeInTheDocument();
        expect(
            within(
                screen.getByRole('region', { name: 'Nutrition overview' }),
            ).getByText('120'),
        ).toBeInTheDocument();
        if (mode === 'create')
            expect(search).toHaveBeenCalledWith(
                '/api/food-search?q=purple%20yam',
                expect.objectContaining({ signal: expect.any(AbortSignal) }),
            );
    },
);

it('shows Nutrition Lab matches in any word order, with the typed name first', async () => {
    vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                results: [
                    {
                        fdcId: 1,
                        name: 'Green peas, frozen',
                        description: 'Peas, green, frozen, unprepared',
                        per100g: { kcal: 77 },
                    },
                ],
            }),
        }),
    );
    const user = userEvent.setup();
    render(<CreateRecipe savedIngredients={[]} onSave={vi.fn()} />);
    await user.type(
        screen.getByRole('combobox', { name: 'Ingredient 1' }),
        'forzen green peas',
    );
    expect(
        await screen.findByRole('option', { name: 'Green peas, frozen' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('option')[0]).toHaveAccessibleName(
        'Enter forzen green peas manually',
    );
});

it('lets a recipe use an ingredient that is absent from Nutrition Lab', async () => {
    vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ results: [] }),
        }),
    );
    const user = userEvent.setup();
    render(<CreateRecipe savedIngredients={[]} onSave={vi.fn()} />);
    await user.type(
        screen.getByRole('combobox', { name: 'Ingredient 1' }),
        'Moonbean',
    );
    await screen.findByRole('option', {
        name: 'Enter Moonbean manually',
    });
    await user.click(
        screen.getByRole('option', { name: 'Enter Moonbean manually' }),
    );
    await user.click(
        screen.getByRole('button', { name: /Open Moonbean nutrition/ }),
    );
    expect(
        screen.getByRole('button', { name: 'Doesn’t look right?' }),
    ).toBeInTheDocument();
    await user.click(
        screen.getByRole('button', { name: 'Doesn’t look right?' }),
    );
    await user.click(fixMenuOption('Correct the numbers'));
    for (const [label, value] of [
        ['Calories', '95'],
        ['Protein', '5'],
        ['Carbohydrate', '12'],
        ['Total fat', '3'],
    ]) {
        await user.type(
            screen.getByRole('spinbutton', {
                name: `${label} per 100 grams`,
            }),
            value,
        );
    }
    await user.click(
        screen.getByRole('button', { name: 'Save ingredient changes' }),
    );
    await user.click(screen.getByRole('button', { name: 'Close sheet' }));
    await waitFor(() =>
        expect(
            within(
                screen.getByRole('region', { name: 'Nutrition overview' }),
            ).getByText('95'),
        ).toBeInTheDocument(),
    );
});

it('supports keyboard selection from ingredient suggestions', async () => {
    const user = userEvent.setup();
    render(<CreateRecipe savedIngredients={[]} onSave={vi.fn()} />);
    const input = screen.getByRole('combobox', { name: 'Ingredient 1' });
    await user.type(input, 'spin');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(
        screen.getByRole('button', { name: 'Open Spinach nutrition' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
});

it('commits an ingredient with Return without submitting the recipe', async () => {
    const user = userEvent.setup();
    const save = vi.fn();
    render(<CreateRecipe savedIngredients={[]} onSave={save} />);
    const input = screen.getByRole('combobox', { name: 'Ingredient 1' });
    await user.type(input, 'Spinach{Enter}');
    expect(
        screen.getByRole('button', { name: 'Open Spinach nutrition' }),
    ).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
});

it('uses cached nutrition on Enter without waiting for another lookup', async () => {
    vi.spyOn(
        micronutrientService,
        'getCachedIngredientNutrition',
    ).mockReturnValue({
        name: 'Rice, dry',
        caloriesPer100g: 360,
        proteinPer100g: 7,
        carbohydratePer100g: 79,
        fatPer100g: 1,
    });
    const lookup = vi.spyOn(micronutrientService, 'getIngredientNutrition');
    const user = userEvent.setup();
    render(<CreateRecipe savedIngredients={[]} onSave={vi.fn()} />);
    await user.type(
        screen.getByRole('combobox', { name: 'Ingredient 1' }),
        'cached rice{Enter}',
    );

    expect(
        within(
            screen.getByRole('region', { name: 'Nutrition overview' }),
        ).getByText('360'),
    ).toBeInTheDocument();
    expect(lookup).not.toHaveBeenCalled();
});

it.each(['create', 'edit'])(
    'removes an ingredient by swiping left in %s mode',
    async (mode) => {
        const user = userEvent.setup();
        const { container } = render(
            <CreateRecipe
                savedIngredients={[]}
                onSave={vi.fn()}
                initialRecipe={
                    mode === 'edit'
                        ? {
                              recipeName: 'Tofu bowl',
                              ingredients: [
                                  {
                                      name: 'Tofu',
                                      weight: 100,
                                      caloriesPer100g: 130,
                                      proteinPer100g: 15,
                                      carbohydratePer100g: 5,
                                      fatPer100g: 4,
                                  },
                              ],
                              instructions: [],
                          }
                        : undefined
                }
            />,
        );
        if (mode === 'create') {
            await user.type(
                screen.getByRole('combobox', { name: 'Ingredient 1' }),
                'Spinach{Enter}',
            );
        }

        const content = container.querySelector(
            '.meal-ingredient-swipe-content',
        )!;
        const remove = container.querySelector<HTMLButtonElement>(
            '.meal-ingredient-swipe-remove',
        )!;
        expect(remove).toHaveAttribute('aria-hidden', 'true');
        fireEvent.pointerDown(content, {
            pointerId: 1,
            pointerType: 'touch',
            clientX: 150,
            clientY: 20,
        });
        fireEvent.pointerMove(content, {
            pointerId: 1,
            pointerType: 'touch',
            clientX: 60,
            clientY: 20,
        });
        fireEvent.pointerUp(content, {
            pointerId: 1,
            pointerType: 'touch',
            clientX: 60,
            clientY: 20,
        });
        expect(remove).toHaveAttribute('aria-hidden', 'false');
        await user.click(remove);
        await waitFor(() =>
            expect(
                container.querySelector('.journal-ingredient-edit-row'),
            ).not.toBeInTheDocument(),
        );
    },
);

it('updates the recipe nutrition preview from the ingredient sheet', async () => {
    const user = userEvent.setup();
    render(
        <CreateRecipe
            savedIngredients={[
                {
                    ingredientId: 'tofu-1',
                    name: 'Tofu',
                    caloriesPer100g: 130,
                    proteinPer100g: 15,
                    carbohydratePer100g: 5,
                    fatPer100g: 4,
                },
            ]}
            onSave={vi.fn()}
        />,
    );
    await user.type(
        screen.getByRole('combobox', { name: 'Ingredient 1' }),
        'Tofu{Enter}',
    );
    await user.click(
        screen.getByRole('button', { name: 'Open Tofu nutrition' }),
    );
    await user.click(
        screen.getByRole('button', { name: 'Doesn’t look right?' }),
    );
    await user.click(fixMenuOption('Correct the numbers'));
    const calories = screen.getByRole('spinbutton', {
        name: 'Calories per 100 grams',
    });
    await user.clear(calories);
    await user.type(calories, '200');
    await user.click(
        screen.getByRole('button', { name: 'Save ingredient changes' }),
    );
    await user.click(screen.getByRole('button', { name: 'Close sheet' }));
    await waitFor(() =>
        expect(
            screen.queryByRole('dialog', { name: 'Ingredient nutrition' }),
        ).not.toBeInTheDocument(),
    );
    expect(
        within(
            screen.getByRole('region', { name: 'Nutrition overview' }),
        ).getByText('200'),
    ).toBeInTheDocument();
});

it('renames an ingredient from its sheet title', async () => {
    const user = userEvent.setup();
    render(
        <CreateRecipe
            savedIngredients={[
                {
                    ingredientId: 'tofu-1',
                    name: 'Tofu',
                    caloriesPer100g: 130,
                    proteinPer100g: 15,
                    carbohydratePer100g: 5,
                    fatPer100g: 4,
                },
            ]}
            onSave={vi.fn()}
        />,
    );
    await user.type(
        screen.getByRole('combobox', { name: 'Ingredient 1' }),
        'To',
    );
    await user.click(screen.getByRole('option', { name: 'Tofu, saved' }));
    await user.click(
        screen.getByRole('button', { name: 'Open Tofu nutrition' }),
    );
    const sheet = screen.getByRole('dialog', { name: 'Ingredient nutrition' });
    await user.click(
        within(sheet).getByRole('button', { name: 'Rename Tofu' }),
    );
    const name = within(sheet).getByRole('textbox', {
        name: 'Ingredient name',
    });
    await user.clear(name);
    await user.type(name, 'Silken tofu{Enter}');
    // The sheet stays open on the new name, and the row takes it.
    expect(
        await within(sheet).findByRole('button', {
            name: 'Rename Silken tofu',
        }),
    ).toBeInTheDocument();
    expect(
        screen.getByRole('button', { name: 'Open Silken tofu nutrition' }),
    ).toBeInTheDocument();
});

it('enters ingredients as on My Diary: name, weight, next name', async () => {
    vi.spyOn(
        micronutrientService,
        'getCachedIngredientNutrition',
    ).mockReturnValue({
        name: 'Walnuts',
        caloriesPer100g: 654,
        proteinPer100g: 15,
        carbohydratePer100g: 14,
        fatPer100g: 65,
    });
    const user = userEvent.setup();
    render(<CreateRecipe savedIngredients={[]} onSave={vi.fn()} />);
    await user.type(
        screen.getByRole('combobox', { name: 'Ingredient 1' }),
        '2 walnuts{Enter}',
    );
    // Counted in pieces, the amount focused so typing replaces it.
    const pieces = screen.getByRole('spinbutton', {
        name: 'Walnuts pieces',
    });
    expect(pieces).toHaveFocus();
    expect(pieces).toHaveValue(2);
    // No empty name field under it while the weight is typed, but a number
    // pad's "next" (no Enter; focus moves on with no tap) opens one rather
    // than jumping past the list to Seasonings.
    expect(
        screen.queryByRole('combobox', { name: 'Ingredient 2' }),
    ).not.toBeInTheDocument();
    act(() => screen.getByRole('textbox', { name: 'Add seasoning' }).focus());
    expect(
        screen.getByRole('combobox', { name: 'Ingredient 2' }),
    ).toHaveFocus();
    act(() => pieces.focus());
    await user.keyboard('{Enter}');
    expect(
        screen.getByRole('combobox', { name: 'Ingredient 2' }),
    ).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(
        screen.queryByRole('combobox', { name: 'Ingredient 2' }),
    ).not.toBeInTheDocument();
    // The unit switches to grams, keeping the weight.
    await user.click(screen.getByRole('button', { name: /switch to grams/ }));
    expect(
        screen.getByRole('spinbutton', { name: 'Walnuts weight in grams' }),
    ).toBeInTheDocument();
    // Tapping the name corrects it in place.
    await user.click(screen.getByRole('button', { name: 'Rename Walnuts' }));
    expect(screen.getByRole('combobox', { name: 'Ingredient 1' })).toHaveValue(
        'Walnuts',
    );
});

it('shows the small ＋ under the list once done adding, as on My Diary', async () => {
    const user = userEvent.setup();
    render(<CreateRecipe savedIngredients={[]} onSave={vi.fn()} />);
    // A new recipe starts with the name field and no ＋.
    expect(
        screen.queryByRole('button', { name: 'Add ingredient' }),
    ).not.toBeInTheDocument();
    await user.type(
        screen.getByRole('combobox', { name: 'Ingredient 1' }),
        'oats{Enter}',
    );
    // Leaving the list puts the empty name field away for the ＋.
    await user.click(screen.getByRole('textbox', { name: 'Recipe name' }));
    expect(
        screen.queryByRole('combobox', { name: 'Ingredient 2' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add ingredient' }));
    expect(
        screen.getByRole('combobox', { name: 'Ingredient 2' }),
    ).toHaveFocus();
});

it('adds seasonings one per line and saves them', async () => {
    const user = userEvent.setup();
    const save = vi.fn().mockResolvedValue(undefined);
    render(
        <CreateRecipe
            savedIngredients={[
                {
                    ingredientId: 'tofu-1',
                    name: 'Tofu',
                    caloriesPer100g: 130,
                    proteinPer100g: 15,
                    carbohydratePer100g: 5,
                    fatPer100g: 4,
                },
            ]}
            onSave={save}
        />,
    );
    await user.type(
        screen.getByRole('textbox', { name: 'Recipe name' }),
        'Tofu bowl',
    );
    await user.type(
        screen.getByRole('combobox', { name: 'Ingredient 1' }),
        'Tofu{Enter}',
    );
    const section = screen.getByRole('region', { name: 'Seasonings' });
    const add = within(section).getByRole('textbox', { name: 'Add seasoning' });
    // Enter adds it and stays for the next; a comma splits names.
    await user.type(add, 'cumin{Enter}smoked paprika, thyme,');
    expect(add).toHaveFocus();
    // A common one, a tap away.
    await user.click(within(section).getByRole('button', { name: 'Add Salt' }));
    await user.click(
        within(section).getByRole('button', { name: 'Remove Thyme' }),
    );
    // Still typed when saving: added too.
    await user.type(add, 'black pepper');
    fireEvent.submit(document.getElementById('create-recipe-form')!);

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][0].seasonings).toEqual([
        { name: 'Cumin' },
        { name: 'Smoked paprika' },
        { name: 'Salt' },
        { name: 'Black pepper' },
    ]);
});
