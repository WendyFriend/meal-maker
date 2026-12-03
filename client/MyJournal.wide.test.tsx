import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MyJournal from './MyJournal';
import { getJournalEntries } from './services/journalService';
import type { JournalEntry } from '../shared/types/journal';

vi.mock('./services/recipeService', () => ({
    getRecipes: vi.fn(),
    saveRecipe: vi.fn(),
}));
vi.mock('./services/journalService', () => ({
    saveJournalEntry: vi.fn(),
    deleteJournalEntry: vi.fn(),
    getJournalEntries: vi.fn(),
    reorderJournalEntries: vi.fn(),
    updateJournalEntryIngredients: vi.fn(),
    updateJournalEntryName: vi.fn(),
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

const entry: JournalEntry = {
    id: '1',
    eatenAt: '2026-10-29T10:30:00+11:00',
    mealName: 'Fruit snack',
    ingredients: [
        {
            name: 'Apple',
            weight: 100,
            caloriesPer100g: 52,
            proteinPer100g: 0.3,
            carbohydratePer100g: 14,
            fatPer100g: 0.2,
        },
    ],
};

function mockWidth(wide: boolean) {
    const listeners = new Set<() => void>();
    const list = {
        matches: wide,
        media: '(min-width: 1024px)',
        addEventListener: (_: string, listener: () => void) =>
            listeners.add(listener),
        removeEventListener: (_: string, listener: () => void) =>
            listeners.delete(listener),
    };
    vi.stubGlobal('matchMedia', (query: string) =>
        query === '(min-width: 1024px)'
            ? list
            : {
                  matches: false,
                  addEventListener() {},
                  removeEventListener() {},
              },
    );
    return (next: boolean) => {
        list.matches = next;
        for (const listener of listeners) listener();
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getJournalEntries).mockResolvedValue([entry]);
});
afterEach(() => vi.unstubAllGlobals());

describe('My Diary on wide screens', () => {
    it('lays the day out beside its card, and keeps working when the window narrows', async () => {
        const setWide = mockWidth(true);
        render(<MyJournal />);
        const card = await screen.findByRole('complementary', {
            name: 'This day',
        });
        expect(card).toHaveTextContent('Add meal');
        expect(
            screen.getByRole('button', { name: 'Previous week' }),
        ).toBeInTheDocument();
        act(() => setWide(false));
        expect(
            screen.queryByRole('complementary', { name: 'This day' }),
        ).not.toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: 'Previous day' }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('group', { name: 'Daily nutrition summary' }),
        ).toBeInTheDocument();
    });
});
