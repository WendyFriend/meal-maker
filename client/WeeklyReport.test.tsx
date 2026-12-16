import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import WeeklyReport from './WeeklyReport';
import { getJournalEntriesBetween } from './services/journalService';

vi.mock('./services/journalService', () => ({
    getJournalEntriesBetween: vi.fn(),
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

const oats = (grams: number) => ({
    name: 'Oats',
    weight: grams,
    caloriesPer100g: 400,
    proteinPer100g: 10,
    carbohydratePer100g: 60,
    fatPer100g: 10,
    fiberPer100g: 10,
});

beforeEach(() => {
    // Friday 27 November 2026, midday.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 27, 12));
    vi.mocked(getJournalEntriesBetween).mockResolvedValue([
        {
            id: 'monday',
            eatenAt: new Date(2026, 10, 23, 8).toISOString(),
            mealName: 'Breakfast',
            ingredients: [oats(500)],
        },
        {
            id: 'wednesday',
            eatenAt: new Date(2026, 10, 25, 8).toISOString(),
            mealName: 'Breakfast',
            ingredients: [oats(300)],
        },
    ]);
});

afterEach(() => {
    vi.useRealTimers();
});

it('shows the daily average, a bar per day, and a tapped day', async () => {
    const user = userEvent.setup();
    render(<WeeklyReport />);

    expect(await screen.findByText('1,600')).toBeInTheDocument();
    expect(screen.getByText('2 of 7 days logged')).toBeInTheDocument();
    // Key nutrients for the average day: 400 g of oats, 40 g of fibre.
    const nutrients = screen.getByRole('region', {
        name: 'Weekly key nutrients',
    });
    expect(within(nutrients).getByText(/Daily average/)).toBeInTheDocument();
    expect(within(nutrients).getAllByText(/40 g/).length).toBeGreaterThan(0);
    expect(getJournalEntriesBetween).toHaveBeenCalledWith(
        new Date(2026, 10, 23).toISOString(),
        new Date(2026, 10, 30).toISOString(),
    );
    // Days still to come can't be chosen.
    expect(screen.getByRole('button', { name: /^Saturday/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next week' })).toBeDisabled();

    await user.click(
        screen.getByRole('button', { name: /^Monday: 2,000 kcal/ }),
    );
    expect(screen.getByText('2,000')).toBeInTheDocument();
    const macros = screen.getByRole('region', { name: 'Monday’s macros' });
    expect(within(macros).getByText('300 g')).toBeInTheDocument();
    expect(
        screen.getByRole('region', { name: 'Daily key nutrients' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Monday/ }));
    expect(screen.getByText('1,600')).toBeInTheDocument();
});

it('moves to the week before', async () => {
    const user = userEvent.setup();
    render(<WeeklyReport />);
    await screen.findByText('This week');
    await user.click(screen.getByRole('button', { name: 'Previous week' }));
    expect(screen.getByText('16 – 22 Nov 2026')).toBeInTheDocument();
    expect(getJournalEntriesBetween).toHaveBeenLastCalledWith(
        new Date(2026, 10, 16).toISOString(),
        new Date(2026, 10, 23).toISOString(),
    );
});
