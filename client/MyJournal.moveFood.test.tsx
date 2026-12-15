import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MyJournal from './MyJournal';
import { LONG_PRESS_MS } from './hooks/useLongPressReorder';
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

function renderDiary(open = ['breakfast']) {
    render(
        <MyJournal
            store={store}
            initialDay="2026-10-29"
            initialOpen={open}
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

    it('removes a meal whose last food moves out, and Undo brings it back', async () => {
        const user = userEvent.setup();
        renderDiary(['breakfast', 'lunch']);
        await dragFood('Rice', 'breakfast');
        await waitFor(() =>
            expect(store.entries().map((entry) => entry.mealName)).toEqual([
                'Breakfast',
            ]),
        );
        expect(names('breakfast')).toEqual(['Lentils', 'Oats', 'Rice']);
        // It collapses away first.
        await waitFor(() =>
            expect(screen.queryByText('Lunch')).not.toBeInTheDocument(),
        );
        await screen.findByText('Moved Rice to Breakfast.');

        await user.click(screen.getByRole('button', { name: 'Undo' }));
        await waitFor(() =>
            expect(
                store
                    .entries()
                    .find((entry) => entry.mealName === 'Lunch')
                    ?.ingredients.map((item) => item.name),
            ).toEqual(['Rice']),
        );
        expect(names('breakfast')).toEqual(['Lentils', 'Oats']);
    });
});

describe("A food's own menu", () => {
    const openMenu = async (name: string) => {
        const row = (await screen.findAllByText(name))[0].closest<HTMLElement>(
            '[data-ingredient-drag]',
        )!;
        fireEvent.pointerDown(row, { pointerType: 'mouse', button: 2 });
        fireEvent.contextMenu(row, { clientX: 20, clientY: 20 });
        return screen.findByRole('menu', { name: `${name} actions` });
    };

    it('duplicates a food, and deletes one with Undo', async () => {
        const user = userEvent.setup();
        renderDiary();
        const menu = await openMenu('Oats');
        expect(
            within(menu)
                .getAllByRole('menuitem')
                .map((item) => item.textContent),
        ).toEqual(['Edit', 'Change Food', 'Duplicate', 'Delete']);
        await user.click(
            within(menu).getByRole('menuitem', { name: 'Duplicate' }),
        );
        await waitFor(() =>
            expect(names('breakfast')).toEqual(['Lentils', 'Oats', 'Oats']),
        );

        await user.click(
            within(await openMenu('Lentils')).getByRole('menuitem', {
                name: 'Delete',
            }),
        );
        await waitFor(() =>
            expect(names('breakfast')).toEqual(['Oats', 'Oats']),
        );
        await screen.findByText('Lentils removed.');
        await user.click(screen.getByRole('button', { name: 'Undo' }));
        await waitFor(() =>
            expect(names('breakfast')).toEqual(['Lentils', 'Oats', 'Oats']),
        );
    });

    it("deleting a meal's last food removes the meal", async () => {
        const user = userEvent.setup();
        renderDiary(['lunch']);
        await user.click(
            within(await openMenu('Rice')).getByRole('menuitem', {
                name: 'Delete',
            }),
        );
        await screen.findByText('Meal removed.');
        await waitFor(() =>
            expect(screen.queryByText('Lunch')).not.toBeInTheDocument(),
        );
    });
});

describe('Dragging a food within and off its meal', () => {
    /** Lays rows out 50px apart from y = 100, in a meal and list around them. */
    function layOut() {
        const box = (top: number, height: number, width = 500) =>
            ({
                top,
                bottom: top + height,
                left: 0,
                right: width,
                width,
                height,
                x: 0,
                y: top,
                toJSON: () => ({}),
            }) as DOMRect;
        return vi
            .spyOn(Element.prototype, 'getBoundingClientRect')
            .mockImplementation(function (this: Element) {
                const el = this as HTMLElement;
                if (el.dataset.ingredientDrag !== undefined)
                    return box(
                        100 + Number(el.dataset.ingredientDrag) * 50,
                        50,
                    );
                if (el.matches('[data-food-remove-zone]'))
                    return box(700, 64, 64);
                if (el.matches('ul')) return box(100, 200);
                if (el.dataset.reorderId === 'breakfast') return box(0, 400);
                if (el.matches('ol')) return box(0, 800);
                return box(0, 0, 0);
            });
    }

    async function dragTo(name: string, x: number, y: number) {
        const row = (await screen.findAllByText(name))[0].closest<HTMLElement>(
            '[data-ingredient-drag]',
        )!;
        const meal = row.closest('[data-reorder-id]');
        document.elementFromPoint = () => meal;
        fireEvent.pointerDown(row, {
            pointerType: 'mouse',
            button: 0,
            clientX: 10,
            clientY: 110,
        });
        fireEvent.pointerMove(window, { clientX: x, clientY: y });
        await act(() => new Promise((done) => requestAnimationFrame(done)));
        fireEvent.pointerUp(window, { clientX: x, clientY: y });
    }

    it('reorders a food within its meal', async () => {
        const rects = layOut();
        try {
            renderDiary();
            await dragTo('Lentils', 40, 190);
            await waitFor(() =>
                expect(names('breakfast')).toEqual(['Oats', 'Lentils']),
            );
        } finally {
            rects.mockRestore();
        }
    });

    it('removes a food dragged off the meals, with Undo', async () => {
        const rects = layOut();
        const user = userEvent.setup();
        try {
            renderDiary();
            await dragTo('Oats', 900, 300);
            await waitFor(() =>
                expect(names('breakfast')).toEqual(['Lentils']),
            );
            await screen.findByText('Oats removed.');
            await user.click(screen.getByRole('button', { name: 'Undo' }));
            await waitFor(() =>
                expect(names('breakfast')).toEqual(['Lentils', 'Oats']),
            );
        } finally {
            rects.mockRestore();
        }
    });
});

describe('Removing a food with a finger', () => {
    it('lifts it with a hold and removes it on the bin, with Undo', async () => {
        const rects = vi
            .spyOn(Element.prototype, 'getBoundingClientRect')
            .mockImplementation(function (this: Element) {
                const bin = this.matches('[data-food-remove-zone]');
                return {
                    top: bin ? 700 : 0,
                    bottom: bin ? 764 : 0,
                    left: bin ? 160 : 0,
                    right: bin ? 224 : 0,
                    width: bin ? 64 : 0,
                    height: bin ? 64 : 0,
                    x: 0,
                    y: 0,
                    toJSON: () => ({}),
                } as DOMRect;
            });
        const user = userEvent.setup();
        try {
            renderDiary();
            // A food removed in a test before may still be fading out.
            const row = await waitFor(() => {
                const found = screen
                    .getAllByText('Oats')
                    .map((name) =>
                        name.closest<HTMLElement>('[data-ingredient-drag]'),
                    )
                    .find(Boolean);
                expect(found).toBeTruthy();
                return found!;
            });
            document.elementFromPoint = () => null;
            fireEvent.pointerDown(row, {
                pointerType: 'touch',
                button: 0,
                clientX: 40,
                clientY: 120,
            });
            await act(
                () =>
                    new Promise((done) => setTimeout(done, LONG_PRESS_MS + 50)),
            );
            const bin = document.querySelector('[data-food-remove-zone]')!;
            // Held, it has its menu; the bin comes with the drag.
            expect(screen.getByRole('menu')).toBeInTheDocument();
            expect(bin).not.toHaveAttribute('data-shown');
            fireEvent.touchMove(document, {
                touches: [{ clientX: 190, clientY: 730 }],
            });
            await act(() => new Promise((done) => requestAnimationFrame(done)));
            expect(bin).toHaveAttribute('data-shown');
            expect(bin).toHaveAttribute('data-active');
            fireEvent.touchEnd(document, { touches: [] });
            await waitFor(() =>
                expect(names('breakfast')).toEqual(['Lentils']),
            );
            expect(bin).not.toHaveAttribute('data-shown');
            await screen.findByText('Oats removed.');
            await user.click(screen.getByRole('button', { name: 'Undo' }));
            await waitFor(() =>
                expect(names('breakfast')).toEqual(['Lentils', 'Oats']),
            );
        } finally {
            rects.mockRestore();
        }
    });
});

describe('Holding a food on Android', () => {
    it('lifts with its menu when the system’s long press cancels the pointer', async () => {
        renderDiary();
        const row = await waitFor(() => {
            const found = screen
                .getAllByText('Oats')
                .map((name) =>
                    name.closest<HTMLElement>('[data-ingredient-drag]'),
                )
                .find(Boolean);
            expect(found).toBeTruthy();
            return found!;
        });
        const now = vi.spyOn(performance, 'now');
        try {
            // Cancelled early (a scroll starting): no lift, no menu.
            now.mockReturnValue(1000);
            fireEvent.pointerDown(row, { pointerType: 'touch', button: 0 });
            now.mockReturnValue(1100);
            fireEvent.pointerCancel(row, { pointerType: 'touch' });
            expect(row).not.toHaveAttribute('data-pressing');
            expect(screen.queryByRole('menu')).not.toBeInTheDocument();

            // Held still, then cancelled by the system: it lifts, its
            // menu opens and stays while the finger is down.
            fireEvent.touchStart(row, { touches: [{ clientX: 40 }] });
            now.mockReturnValue(2000);
            fireEvent.pointerDown(row, { pointerType: 'touch', button: 0 });
            now.mockReturnValue(2400);
            act(() => {
                fireEvent.pointerCancel(row, { pointerType: 'touch' });
            });
            fireEvent.contextMenu(row);
            fireEvent.scroll(window);
            expect(screen.getByRole('menu')).toBeInTheDocument();
            fireEvent.touchEnd(document, { touches: [] });
            expect(screen.getByRole('menu')).toBeInTheDocument();
        } finally {
            now.mockRestore();
        }
    });
});

describe('Change Food', () => {
    it("opens the food's name for correcting", async () => {
        const user = userEvent.setup();
        renderDiary();
        // A removed food's puff from the test before may still be fading.
        const row = await waitFor(() => {
            const found = screen
                .getAllByText('Oats')
                .map((name) =>
                    name.closest<HTMLElement>('[data-ingredient-drag]'),
                )
                .find(Boolean);
            expect(found).toBeTruthy();
            return found!;
        });
        fireEvent.pointerDown(row, { pointerType: 'mouse', button: 2 });
        fireEvent.contextMenu(row, { clientX: 20, clientY: 20 });
        const menu = await screen.findByRole('menu', { name: 'Oats actions' });
        expect(
            within(menu)
                .getAllByRole('menuitem')
                .map((item) => item.textContent),
        ).toEqual(['Edit', 'Change Food', 'Duplicate', 'Delete']);
        await user.click(
            within(menu).getByRole('menuitem', { name: 'Change Food' }),
        );
        await waitFor(() =>
            expect(
                document.querySelector<HTMLInputElement>(
                    '.journal-ingredient-rename input',
                ),
            ).toHaveValue('Oats'),
        );
    });
    it("Edit opens the meal with the food's amount focused", async () => {
        const user = userEvent.setup();
        renderDiary();
        const row = await waitFor(() => {
            const found = screen
                .getAllByText('Oats')
                .map((name) =>
                    name.closest<HTMLElement>('[data-ingredient-drag]'),
                )
                .find(Boolean);
            expect(found).toBeTruthy();
            return found!;
        });
        fireEvent.pointerDown(row, { pointerType: 'mouse', button: 2 });
        fireEvent.contextMenu(row, { clientX: 20, clientY: 20 });
        const menu = await screen.findByRole('menu', { name: 'Oats actions' });
        await user.click(within(menu).getByRole('menuitem', { name: 'Edit' }));
        await waitFor(() =>
            expect(
                document.activeElement?.closest('.journal-ingredient-edit-row'),
            ).toHaveTextContent('Oats'),
        );
        expect(document.activeElement).toHaveAttribute('type', 'number');
        expect(document.activeElement).toHaveValue(50);
    });
    it('has no ⋯ on food rows (right-click opens the menu)', async () => {
        renderDiary();
        await waitFor(() =>
            expect(
                document.querySelector('[data-ingredient-drag]'),
            ).toBeTruthy(),
        );
        expect(
            screen.queryByRole('button', { name: 'Oats actions' }),
        ).toBeNull();
    });
});
