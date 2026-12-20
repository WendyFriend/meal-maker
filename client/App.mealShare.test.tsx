import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';
import { getShared } from './services/shareService';
import { mockPickerEnvironment } from './test/pickerEnvironment';

vi.mock('./auth/useAuth', () => ({
    useAuth: () => ({ user: { id: 'user' }, loading: false, signOut: vi.fn() }),
}));
vi.mock('./services/ingredientService', () => ({
    getUserIngredients: vi.fn().mockResolvedValue([]),
    saveUserIngredient: vi.fn(),
    updateUserIngredient: vi.fn(),
    deleteUserIngredient: vi.fn(),
    deleteUserIngredients: vi.fn(async (ids: string[]) => ids),
}));
vi.mock('./services/recipeService', () => ({
    getRecipes: vi.fn().mockResolvedValue([]),
    saveRecipe: vi.fn(),
    deleteRecipe: vi.fn(),
}));
vi.mock('./services/shareService', async (importOriginal) => ({
    ...(await importOriginal<typeof import('./services/shareService')>()),
    getShared: vi.fn(),
}));

const SHARE_ID = '3f1c2b9e-8a4d-4e7f-9b1a-2c3d4e5f6a7b';
const tofu = {
    name: 'Tofu',
    caloriesPer100g: 76,
    proteinPer100g: 8,
    carbohydratePer100g: 1.9,
    fatPer100g: 4.8,
};
const meal = {
    mealName: 'High-protein tofu bowl',
    instructions: ['Cook and serve.'],
    ingredients: [{ ...tofu, weight: 300 }],
};

beforeEach(() => {
    mockPickerEnvironment();
    vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response('{}', { status: 404 })),
    );
});
afterEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
    vi.unstubAllGlobals();
});

it('opens a meal shared from Create on Create, with its ingredients and goals filled in', async () => {
    vi.mocked(getShared).mockResolvedValue({
        kind: 'meal',
        meal: {
            ingredients: ['Tofu'],
            ingredientNutrition: [tofu],
            caloriesGoal: 400,
            proteinGramsGoal: 40,
            meal,
            originalMeal: meal,
        },
    });
    window.history.replaceState(null, '', `/m/${SHARE_ID}`);
    render(<App />);
    expect(getShared).toHaveBeenCalledWith(SHARE_ID);
    expect(
        await screen.findByRole('heading', { name: 'High-protein tofu bowl' }),
    ).toBeInTheDocument();
    expect(
        screen.getByRole('button', { name: 'Remove Tofu' }),
    ).toBeInTheDocument();
    // The link stays in the address bar, to reload or pass on.
    expect(window.location.pathname).toBe(`/m/${SHARE_ID}`);
    // The goals that made it, ready to change.
    expect(
        screen.getAllByText(/400 kcal · 40 g protein/).length,
    ).toBeGreaterThan(0);
});

it('says so when a shared meal is gone', async () => {
    vi.mocked(getShared).mockResolvedValue(null);
    window.history.replaceState(null, '', `/m/${SHARE_ID}`);
    render(<App />);
    expect(
        await screen.findByText('This shared meal isn’t available any more.'),
    ).toBeInTheDocument();
});
