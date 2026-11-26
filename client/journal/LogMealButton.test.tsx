import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LogMealButton from './LogMealButton';
import MealResult from '../meal-generator/components/MealResult';
import {
    deleteJournalEntry,
    saveJournalEntry,
} from '../services/journalService';
import { mockPickerEnvironment } from '../test/pickerEnvironment';
import type { GenerateMealResponse } from '../../shared/types/types';
vi.mock('../services/journalService', () => ({
    saveJournalEntry: vi.fn(),
    deleteJournalEntry: vi.fn(),
}));
vi.mock('../hooks/useMicronutrientLookup', () => ({
    useMicronutrientLookup: () => ({
        data: {},
        loading: false,
        failed: [],
        unmatched: [],
        retry: vi.fn(),
    }),
}));
const meal: GenerateMealResponse = {
    mealName: 'Tofu bowl',
    instructions: [],
    ingredients: [
        {
            name: 'Tofu',
            weight: 125,
            caloriesPer100g: 130,
            proteinPer100g: 15,
            carbohydratePer100g: 6,
            fatPer100g: 4,
        },
    ],
};
beforeEach(() => {
    vi.clearAllMocks();
    mockPickerEnvironment();
    vi.mocked(saveJournalEntry).mockImplementation(async (entry) => ({
        id: 'entry-1',
        ...entry,
    }));
    vi.mocked(deleteJournalEntry).mockResolvedValue(undefined);
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('My Day toggle', () => {
    it('adds the servings eaten of a batch recipe', async () => {
        const user = userEvent.setup();
        render(
            <LogMealButton
                meal={meal}
                servings={5}
                destinationLabel="My Diary"
            />,
        );
        await user.click(
            screen.getByRole('button', { name: 'Add to My Diary' }),
        );
        const sheet = screen.getByRole('dialog', { name: 'Add to My Diary' });
        await user.click(
            screen.getByRole('button', { name: 'More, servings eaten' }),
        );
        await user.click(
            within(sheet).getByRole('button', { name: 'Add to My Diary' }),
        );
        // 2 of 5 servings: 125 g becomes 50 g.
        expect(saveJournalEntry).toHaveBeenCalledWith(
            expect.objectContaining({
                ingredients: [expect.objectContaining({ weight: 50 })],
            }),
        );
    });

    it('defers adding the meal when authentication is required', async () => {
        const user = userEvent.setup();
        const onAuthRequired = vi.fn(() => true);
        render(<LogMealButton meal={meal} onAuthRequired={onAuthRequired} />);

        await user.click(screen.getByRole('button', { name: 'Add to My Day' }));

        expect(onAuthRequired).toHaveBeenCalledOnce();
        expect(saveJournalEntry).not.toHaveBeenCalled();
    });

    it('stacks the My Day action after the bookmark in the header', () => {
        render(<MealResult meal={meal} onChange={vi.fn()} />);
        const bookmark = screen.getByRole('button', { name: 'Save this meal' });
        const add = screen.getByRole('button', { name: 'Add to My Diary' });
        expect(add.closest('.meal-result-actions')).toBe(
            bookmark.closest('.meal-result-actions'),
        );
        expect(
            bookmark.compareDocumentPosition(add) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });
    it('confirms adding the exact entry and removes it without a modal', async () => {
        const outerSave = vi.fn((event) => event.preventDefault());
        const user = userEvent.setup();
        render(
            <form onSubmit={outerSave}>
                <LogMealButton meal={meal} destinationLabel="My Diary" />
            </form>,
        );
        await user.click(
            screen.getByRole('button', { name: 'Add to My Diary' }),
        );
        const feedback = await screen.findByRole('status');
        expect(feedback).toHaveClass('action-toast--floating');
        expect(feedback).toHaveTextContent('Added to My Diary.');
        expect(feedback).toHaveStyle({
            '--action-toast-background': 'var(--toast-bg)',
            '--action-toast-icon': 'var(--toast-icon)',
        });
        expect(saveJournalEntry).toHaveBeenCalledOnce();
        expect(vi.mocked(saveJournalEntry).mock.calls[0][0]).toMatchObject({
            mealName: meal.mealName,
            ingredients: meal.ingredients,
        });
        const remove = screen.getByRole('button', {
            name: 'Remove from My Diary',
        });
        expect(remove).toHaveAttribute('aria-pressed', 'true');
        await user.click(remove);
        expect(deleteJournalEntry).toHaveBeenCalledExactlyOnceWith('entry-1');
        expect(
            screen.getByRole('button', { name: 'Add to My Diary' }),
        ).toHaveAttribute('aria-pressed', 'false');
        expect(
            screen.queryByText('Added to My Diary.'),
        ).not.toBeInTheDocument();
        expect(outerSave).not.toHaveBeenCalled();
    });
    it('dismisses the confirmation automatically without forgetting the journal entry', async () => {
        vi.useFakeTimers();
        render(<LogMealButton meal={meal} />);
        await act(async () => {
            fireEvent.click(
                screen.getByRole('button', { name: 'Add to My Day' }),
            );
        });
        expect(screen.getByRole('status')).toHaveTextContent(
            'Added to My Day.',
        );
        act(() => vi.advanceTimersByTime(1800));
        expect(screen.queryByText('Added to My Day.')).not.toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: 'Remove from My Day' }),
        ).toBeEnabled();
    });
    it('prevents duplicate requests and keeps the correct state after failed additions or removals', async () => {
        let reject!: (error: Error) => void;
        vi.mocked(saveJournalEntry).mockImplementationOnce(
            () =>
                new Promise((_resolve, fail) => {
                    reject = fail;
                }),
        );
        const user = userEvent.setup();
        render(<LogMealButton meal={meal} />);
        const add = screen.getByRole('button', { name: 'Add to My Day' });
        fireEvent.click(add);
        fireEvent.click(add);
        expect(saveJournalEntry).toHaveBeenCalledOnce();
        // Feedback is immediate; the request is still running.
        expect(screen.getByText('Added to My Day.')).toBeInTheDocument();
        expect(add).toHaveAttribute('aria-pressed', 'true');
        expect(add).toHaveAttribute('aria-busy', 'true');
        await act(async () => reject(new Error('offline')));
        expect(add).toHaveAttribute('aria-pressed', 'false');
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Could not add',
        );
        expect(screen.queryByText('Added to My Day.')).not.toBeInTheDocument();
        await user.click(add);
        await screen.findByText('Added to My Day.');
        vi.mocked(deleteJournalEntry).mockRejectedValueOnce(
            new Error('offline'),
        );
        await user.click(
            screen.getByRole('button', { name: 'Remove from My Day' }),
        );
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Could not remove',
        );
        expect(
            screen.getByRole('button', { name: 'Remove from My Day' }),
        ).toBeEnabled();
        expect(screen.queryByText('Added to My Day.')).not.toBeInTheDocument();
    });
    it('disables both add and remove actions when the meal is being edited', async () => {
        const user = userEvent.setup();
        const { rerender } = render(<LogMealButton meal={meal} disabled />);
        const add = screen.getByRole('button', { name: 'Add to My Day' });
        await user.click(add);
        expect(saveJournalEntry).not.toHaveBeenCalled();
        rerender(<LogMealButton meal={meal} />);
        await user.click(screen.getByRole('button', { name: 'Add to My Day' }));
        await user.click(await screen.findByRole('status'));
        rerender(<LogMealButton meal={meal} disabled />);
        expect(
            screen.getByRole('button', { name: 'Remove from My Day' }),
        ).toBeDisabled();
        await user.click(
            screen.getByRole('button', { name: 'Remove from My Day' }),
        );
        expect(deleteJournalEntry).not.toHaveBeenCalled();
    });
});
