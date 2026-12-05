import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import RecipeDetail from './RecipeDetail';
import AddMealSheet from './journal/AddMealSheet';
import { saveJournalEntry } from './services/journalService';
import { getRecipes } from './services/recipeService';
import type { Recipe } from '../shared/types/recipe';

vi.mock('./hooks/useMicronutrientLookup', () => ({
    useMicronutrientLookup: () => ({
        data: {},
        loading: false,
        failed: [],
        unmatched: [],
        retry: vi.fn(),
    }),
}));
vi.mock('./services/journalService', () => ({
    saveJournalEntry: vi.fn(),
    deleteJournalEntry: vi.fn(),
}));
vi.mock('./services/recipeService', async (original) => ({
    ...(await original<typeof import('./services/recipeService')>()),
    getRecipes: vi.fn(),
}));

const tofu = {
    name: 'Tofu',
    weight: 300,
    caloriesPer100g: 130,
    proteinPer100g: 15,
    carbohydratePer100g: 5.6,
    fatPer100g: 4,
    fiberPer100g: 2,
};
const recipe: Recipe = {
    id: 'meal-1',
    userId: 'user',
    recipeName: 'Tofu bowl',
    ingredients: [tofu],
    instructions: ['Cook the tofu.'],
};

beforeAll(() => {
    HTMLDialogElement.prototype.showModal ??= function (
        this: HTMLDialogElement,
    ) {
        this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
        this.open = false;
    };
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

function mockWide() {
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query === '(min-width: 1024px)',
        media: query,
        addEventListener() {},
        removeEventListener() {},
    }));
}

it('lays a recipe out as a listing with Add to My Diary in its card', async () => {
    mockWide();
    vi.mocked(saveJournalEntry).mockResolvedValue({
        id: 'entry',
        eatenAt: new Date().toISOString(),
        mealName: 'Tofu bowl',
        ingredients: [tofu],
    });
    const { container } = render(
        <RecipeDetail recipe={recipe} onSave={vi.fn(async (value) => value)} />,
    );
    expect(container.querySelector('.meal-result-listing')).not.toBeNull();
    // Editable steps keep their cards, not Meal Maker's timeline.
    expect(container.querySelector('.meal-result-timeline')).toBeNull();
    await userEvent.click(
        screen.getByRole('button', { name: 'Add to My Diary' }),
    );
    expect(await screen.findByText('Added to My Diary.')).toBeInTheDocument();
    await waitFor(() =>
        expect(saveJournalEntry).toHaveBeenCalledWith(
            expect.objectContaining({ mealName: 'Tofu bowl' }),
        ),
    );
});

it('picks a recipe from a searchable grid in Add Meal', async () => {
    mockWide();
    vi.mocked(getRecipes).mockResolvedValue([
        recipe,
        { ...recipe, id: 'meal-2', recipeName: 'Lentil soup' },
    ]);
    const onAddRecipe = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(
        <AddMealSheet
            onClose={vi.fn()}
            onAddRecipe={onAddRecipe}
            onManual={vi.fn()}
        />,
    );
    await user.click(
        screen.getByRole('button', { name: /Choose from My Recipes/ }),
    );
    await user.type(
        await screen.findByRole('searchbox', { name: 'Search recipes' }),
        'lentil',
    );
    expect(
        screen.queryByRole('button', { name: 'Add Tofu bowl' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add Lentil soup' }));
    expect(onAddRecipe).toHaveBeenCalledWith(
        expect.objectContaining({ recipeName: 'Lentil soup' }),
        1,
    );
});
