import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import MyMeals from './MyMeals';
import { getRecipes } from './services/recipeService';
import { saveJournalEntry } from './services/journalService';
import type { Recipe } from '../shared/types/recipe';

vi.mock('./services/recipeService', () => ({
    getRecipes: vi.fn(),
    deleteRecipes: vi.fn(),
    saveRecipe: vi.fn(),
}));
vi.mock('./services/journalService', () => ({
    saveJournalEntry: vi.fn(),
    deleteJournalEntry: vi.fn(),
}));

const recipe: Recipe = {
    id: '1',
    userId: 'user',
    recipeName: 'Tofu bowl',
    servings: 2,
    ingredients: [
        {
            name: 'Tofu',
            weight: 300,
            caloriesPer100g: 130,
            proteinPer100g: 15,
            carbohydratePer100g: 5.6,
            fatPer100g: 4,
        },
    ],
    instructions: [],
};

function mockWidth(wide: boolean) {
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query === '(min-width: 1024px)' ? wide : false,
        media: query,
        addEventListener() {},
        removeEventListener() {},
    }));
}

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
beforeEach(() => {
    vi.clearAllMocks();
    localStorage.removeItem('meal-maker:show-recipe-nutrition');
    vi.mocked(getRecipes).mockResolvedValue([recipe]);
});
afterEach(() => vi.unstubAllGlobals());

describe('My Recipes on wide screens', () => {
    it('adds a recipe to My Diary from its right-click menu', async () => {
        mockWidth(true);
        vi.mocked(saveJournalEntry).mockResolvedValue({
            id: 'entry',
            eatenAt: '2026-12-04T08:00:00Z',
            mealName: 'Tofu bowl',
            ingredients: [],
        });
        render(<MyMeals onOpenRecipe={vi.fn()} />);
        const card = (await screen.findByText('Tofu bowl')).closest(
            '.saved-collection-row-wrapper',
        )!;
        fireEvent.contextMenu(card, { clientX: 40, clientY: 40 });
        const menu = screen.getByRole('menu', { name: 'Tofu bowl actions' });
        expect(
            within(menu)
                .getAllByRole('menuitem')
                .map((item) => item.textContent),
        ).toEqual(['Add to My Diary', 'Edit', 'Duplicate', 'Delete']);
        fireEvent.click(
            within(menu).getByRole('menuitem', { name: 'Add to My Diary' }),
        );
        // A batch of two asks how many servings were eaten first.
        const sheet = await screen.findByRole('dialog', {
            name: 'Add to My Diary',
        });
        fireEvent.click(
            within(sheet).getByRole('button', { name: 'Add to My Diary' }),
        );
        await waitFor(() =>
            expect(saveJournalEntry).toHaveBeenCalledWith(
                expect.objectContaining({
                    mealName: 'Tofu bowl',
                    ingredients: [expect.objectContaining({ weight: 150 })],
                }),
            ),
        );
        expect(
            await screen.findByText('Added to My Diary.'),
        ).toBeInTheDocument();
    });

    it('shows recipes as cards under a toolbar', async () => {
        mockWidth(true);
        const { container } = render(<MyMeals onOpenRecipe={vi.fn()} />);
        expect(await screen.findByText('Tofu bowl')).toBeInTheDocument();
        expect(container.querySelector('.collection-grid')).not.toBeNull();
        expect(
            container.querySelector(
                '.collection-toolbar .saved-collection-search-field',
            ),
        ).not.toBeNull();
        expect(screen.getByText('1 recipe')).toBeInTheDocument();
        // No Select or show/hide buttons there: nutrition always shows.
        expect(screen.queryByRole('switch')).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: 'Select recipes' }),
        ).not.toBeInTheDocument();
        expect(screen.getByText('1 ingredient')).toBeInTheDocument();
        // One serving: 150 g of tofu, with no servings count or protein.
        expect(screen.getByText('195 kcal')).toBeInTheDocument();
        expect(screen.getByText(/per serving$/)).toBeInTheDocument();
        expect(screen.queryByText(/protein/)).not.toBeInTheDocument();
        // Add to My Diary is in the card's menu, not on the card.
        expect(
            screen.queryByRole('button', { name: 'Add to My Diary' }),
        ).not.toBeInTheDocument();
        // A card's hover check starts selecting with that card chosen.
        fireEvent.click(
            screen.getByRole('button', { name: 'Select Tofu bowl' }),
        );
        expect(
            screen.getByRole('heading', { name: '1 Selected' }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: 'Deselect Tofu bowl' }),
        ).toHaveAttribute('aria-pressed', 'true');
    });

    it('keeps the grouped list on narrower screens', async () => {
        mockWidth(false);
        const { container } = render(<MyMeals onOpenRecipe={vi.fn()} />);
        expect(await screen.findByText('Tofu bowl')).toBeInTheDocument();
        expect(container.querySelector('.collection-grid')).toBeNull();
        expect(
            screen.getByText(
                'Per serving: 195 kcal · 23 g protein · — g fibre',
            ),
        ).toBeInTheDocument();
    });
});
