import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import SharedPage from './SharedPage';
import { getShared } from './services/shareService';
import { useAuth } from './auth/useAuth';
import { savePending } from './services/pendingSave';
import { mockPickerEnvironment } from './test/pickerEnvironment';

vi.mock('./services/shareService', () => ({ getShared: vi.fn() }));
vi.mock('./auth/useAuth', () => ({ useAuth: vi.fn() }));
vi.mock('./services/ingredientService', () => ({
    getUserIngredients: vi.fn(async () => []),
    saveUserIngredient: vi.fn(),
}));
vi.mock('./services/pendingSave', async (importOriginal) => ({
    ...(await importOriginal<typeof import('./services/pendingSave')>()),
    savePending: vi.fn(async () => ({
        message: 'Saved to My Diary.',
        path: '/my-diary',
    })),
}));

const oats = {
    name: 'Rolled oats',
    weight: 50,
    caloriesPer100g: 380,
    proteinPer100g: 13,
    carbohydratePer100g: 66,
    fatPer100g: 7,
};

const sharedDay = {
    kind: 'day' as const,
    day: '2026-11-27',
    entries: [
        {
            id: 'entry-1',
            // Midday, so it is the 27th wherever the test runs.
            eatenAt: new Date(2026, 10, 27, 12).toISOString(),
            mealName: 'Breakfast',
            ingredients: [oats],
        },
    ],
};

function signedIn(user: { id: string } | null) {
    vi.mocked(useAuth).mockReturnValue({
        user,
        session: null,
        loading: false,
        signIn: vi.fn(),
        signUp: vi.fn(),
        signInWithGoogle: vi.fn(),
        signOut: vi.fn(),
    } as unknown as ReturnType<typeof useAuth>);
}

beforeEach(() => {
    mockPickerEnvironment();
    vi.mocked(getShared).mockReset();
    vi.mocked(savePending).mockClear();
    signedIn(null);
    localStorage.clear();
});
afterEach(() => localStorage.clear());

it('opens a shared day as My Diary, which anyone can change', async () => {
    vi.mocked(getShared).mockResolvedValue(sharedDay);
    render(<SharedPage id="share-1" />);

    expect(
        await screen.findByRole('heading', { name: 'My Diary' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: 'Meals' })).toHaveAttribute(
        'aria-selected',
        'true',
    );
    // Its meals open, with their totals, and a meal can be added.
    expect(await screen.findByText('Breakfast')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Meal total' })).toHaveTextContent(
        '190 kcal',
    );
    expect(screen.getByRole('button', { name: 'Add meal' })).toBeEnabled();
    // Already a link: no Share.
    expect(
        screen.queryByRole('button', { name: 'Share this day' }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Food List' }));
    expect(
        within(
            screen.getByRole('list', { name: 'Foods for the day' }),
        ).getByText('Rolled oats'),
    ).toBeInTheDocument();
});

it('asks a guest to create an account to save, holding what they made', async () => {
    vi.mocked(getShared).mockResolvedValue(sharedDay);
    const user = userEvent.setup();
    render(<SharedPage id="share-1" />);
    await screen.findByText('Breakfast');

    await user.click(screen.getByRole('button', { name: 'Save to My Diary' }));
    expect(
        await screen.findByRole('heading', {
            name: 'Create your Meal Maker account',
        }),
    ).toBeInTheDocument();
    expect(savePending).not.toHaveBeenCalled();
    const held = JSON.parse(localStorage.getItem('meal-maker-pending-save')!);
    expect(held.kind).toBe('meals');
    expect(held.meals).toEqual([
        expect.objectContaining({ mealName: 'Breakfast' }),
    ]);
});

it('saves what a guest kept once they sign in', async () => {
    vi.mocked(getShared).mockResolvedValue(sharedDay);
    localStorage.setItem(
        'meal-maker-pending-save',
        JSON.stringify({ kind: 'meals', meals: [] }),
    );
    signedIn({ id: 'viewer' });
    render(<SharedPage id="share-1" />);
    await waitFor(() =>
        expect(savePending).toHaveBeenCalledWith({ kind: 'meals', meals: [] }),
    );
    expect(await screen.findByText('Saved to My Diary.')).toBeInTheDocument();
    expect(localStorage.getItem('meal-maker-pending-save')).toBeNull();
});

it('lets a signed-in viewer save straight away', async () => {
    vi.mocked(getShared).mockResolvedValue(sharedDay);
    signedIn({ id: 'viewer' });
    const user = userEvent.setup();
    render(<SharedPage id="share-1" />);
    await screen.findByText('Breakfast');
    await user.click(screen.getByRole('button', { name: 'Save to My Diary' }));
    await waitFor(() => expect(savePending).toHaveBeenCalledOnce());
    expect(vi.mocked(savePending).mock.calls[0][0]).toMatchObject({
        kind: 'meals',
        meals: [expect.objectContaining({ mealName: 'Breakfast' })],
    });
    expect(
        screen.queryByRole('heading', {
            name: 'Create your Meal Maker account',
        }),
    ).not.toBeInTheDocument();
});

it('opens a shared recipe as Recipe Detail, saved to My Recipes', async () => {
    vi.mocked(getShared).mockResolvedValue({
        kind: 'recipe',
        recipe: {
            id: 'recipe-1',
            userId: 'sharer',
            recipeName: 'Porridge',
            ingredients: [oats],
            instructions: ['Simmer.'],
        },
    });
    const user = userEvent.setup();
    render(<SharedPage id="share-1" />);
    expect(
        await screen.findByRole('heading', { name: 'Porridge' }),
    ).toBeInTheDocument();
    // The ingredients can be edited, as on Recipe Detail.
    expect(
        screen.getByRole('button', { name: 'Edit ingredients' }),
    ).toBeInTheDocument();
    await user.click(
        screen.getByRole('button', { name: 'Save to My Recipes' }),
    );
    await waitFor(() =>
        expect(localStorage.getItem('meal-maker-pending-save')).not.toBeNull(),
    );
    const held = JSON.parse(localStorage.getItem('meal-maker-pending-save')!);
    expect(held).toMatchObject({
        kind: 'recipe',
        recipe: { recipeName: 'Porridge', ingredients: [oats] },
    });
    expect(held.recipe).not.toHaveProperty('id');
});

it("shows the recipe's own photos, view only", async () => {
    vi.mocked(getShared).mockResolvedValue({
        kind: 'recipe',
        recipe: {
            id: 'recipe-1',
            userId: 'sharer',
            recipeName: 'Porridge',
            ingredients: [oats],
            instructions: [],
            photoUrl: 'https://example.test/a.jpg',
            photoUrls: [
                'https://example.test/a.jpg',
                'https://example.test/b.jpg',
            ],
        },
    });
    render(<SharedPage id="share-1" />);
    expect(
        await screen.findByRole('button', { name: 'View recipe photos (2)' }),
    ).toBeInTheDocument();
    expect(
        screen.queryByRole('button', { name: /add.*photo/i }),
    ).not.toBeInTheDocument();
});

it('keeps shared pages out of search results', () => {
    vi.mocked(getShared).mockReturnValue(new Promise(() => {}));
    const { unmount } = render(<SharedPage id="share-1" />);
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
        'content',
        'noindex, nofollow',
    );
    unmount();
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
});

it('says when a link is no longer there', async () => {
    vi.mocked(getShared).mockResolvedValue(null);
    render(<SharedPage id="gone" />);
    expect(
        await screen.findByRole('heading', {
            name: 'This link isn’t available',
        }),
    ).toBeInTheDocument();
});
