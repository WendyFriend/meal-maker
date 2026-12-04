import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MyJournal from './MyJournal';
import { pageJournal } from './journal/journalStore';
import type { JournalEntry } from '../shared/types/journal';
import type { MealIngredient } from '../shared/types/types';

vi.mock('./services/recipeService', () => ({
    getRecipes: vi.fn().mockResolvedValue([]),
    saveRecipe: vi.fn(),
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

const food = (name: string, weight: number): MealIngredient => ({
    name,
    weight,
    caloriesPer100g: 100,
    proteinPer100g: 10,
    carbohydratePer100g: 10,
    fatPer100g: 1,
});
const at = (hour: number) => new Date(2026, 9, 29, hour).toISOString();

let store: ReturnType<typeof pageJournal>;
beforeEach(() => {
    const entries: JournalEntry[] = [
        {
            id: 'breakfast',
            eatenAt: at(8),
            mealName: 'Breakfast',
            ingredients: [food('Lentils', 50), food('Oats', 50)],
        },
        {
            id: 'lunch',
            eatenAt: at(13),
            mealName: 'Lunch',
            ingredients: [food('Rice', 100)],
        },
    ];
    store = pageJournal(entries);
});

function names(id: string) {
    return store
        .entries()
        .find((entry) => entry.id === id)
        ?.ingredients.map((ingredient) => ingredient.name);
}

/** Drags `name` with a mouse and lets go over the meal `target`. */
async function dragFood(name: string, target: string, altKey = false) {
    const row = (await screen.findAllByText(name))[0].closest<HTMLElement>(
        '[data-ingredient-drag]',
    )!;
    const drop = document.querySelector(`[data-drop-meal="${target}"]`);
    document.elementFromPoint = () => drop;
    fireEvent.pointerDown(row, {
        pointerType: 'mouse',
        button: 0,
        clientX: 10,
        clientY: 10,
    });
    fireEvent.pointerMove(window, { clientX: 40, clientY: 80 });
    await act(() => new Promise((done) => requestAnimationFrame(done)));
    fireEvent.pointerUp(window, { clientX: 40, clientY: 80, altKey });
}

function renderDiary() {
    render(
        <MyJournal
            store={store}
            initialDay="2026-10-29"
            initialOpen={['breakfast']}
            shareable={false}
        />,
    );
}

describe('Moving a food between meals', () => {
    it('drags a food to another meal, and Undo puts it back', async () => {
        const user = userEvent.setup();
        renderDiary();
        await dragFood('Oats', 'lunch');
        await waitFor(() => expect(names('breakfast')).toEqual(['Lentils']));
        expect(names('lunch')).toEqual(['Rice', 'Oats']);
        expect(
            await screen.findByText('Moved Oats to Lunch.'),
        ).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Undo' }));
        await waitFor(() =>
            expect(names('breakfast')).toEqual(['Lentils', 'Oats']),
        );
        expect(names('lunch')).toEqual(['Rice']);
    });

    it('copies with Alt, and makes a new meal from the drop zone', async () => {
        renderDiary();
        await dragFood('Oats', 'lunch', true);
        await waitFor(() => expect(names('lunch')).toEqual(['Rice', 'Oats']));
        expect(names('breakfast')).toEqual(['Lentils', 'Oats']);

        await screen.findByText('Copied Oats to Lunch.');
        const row = screen
            .getAllByText('Lentils')[0]
            .closest<HTMLElement>('[data-ingredient-drag]')!;
        fireEvent.pointerDown(row, {
            pointerType: 'mouse',
            button: 0,
            clientX: 10,
            clientY: 10,
        });
        fireEvent.pointerMove(window, { clientX: 40, clientY: 80 });
        const zone = await screen.findByText('New meal');
        document.elementFromPoint = () => zone;
        fireEvent.pointerMove(window, { clientX: 40, clientY: 90 });
        await act(() => new Promise((done) => requestAnimationFrame(done)));
        fireEvent.pointerUp(window, { clientX: 40, clientY: 80 });
        await waitFor(() => expect(store.entries()).toHaveLength(3));
        const made = store.entries()[2];
        expect(made.ingredients.map((item) => item.name)).toEqual(['Lentils']);
        expect(made.mealName).toBe('Thursday lentils');
        expect(names('breakfast')).toEqual(['Oats']);
    });
});
