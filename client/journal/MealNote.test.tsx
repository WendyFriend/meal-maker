import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import type { JournalEntry } from '../../shared/types/journal';
import { AccountGateContext } from '../auth/AccountGate';
import MealNote from './MealNote';
import { preparePhoto, uploadPhoto } from '../services/photoService';

vi.mock('../services/photoService', () => ({
    preparePhoto: vi.fn(async (file: Blob) => file),
    uploadPhoto: vi.fn(),
}));
import { pageJournal } from './journalStore';

const entry: JournalEntry = {
    id: 'meal-1',
    eatenAt: '2026-11-28T18:00:00.000Z',
    mealName: 'Pumpkin curry',
    ingredients: [],
};

it('saves a note when it is left, only if it changed', async () => {
    const onChange = vi.fn(async () => {});
    const user = userEvent.setup();
    render(<MealNote entry={entry} onChange={onChange} />);
    const field = screen.getByRole('textbox', {
        name: 'Note about Pumpkin curry',
    });
    expect(field).toHaveAttribute('placeholder', 'How was it?');
    await user.click(field);
    await user.tab();
    expect(onChange).not.toHaveBeenCalled();
    await user.click(field);
    await user.type(field, 'So yummy, again!');
    await user.tab();
    expect(onChange).toHaveBeenCalledWith({ note: 'So yummy, again!' });
});

it('puts the note back on Escape', async () => {
    const onChange = vi.fn(async () => {});
    const user = userEvent.setup();
    render(
        <MealNote
            entry={{ ...entry, note: 'Less salt next time.' }}
            onChange={onChange}
        />,
    );
    const field = screen.getByRole('textbox', {
        name: 'Note about Pumpkin curry',
    });
    await user.click(field);
    await user.type(field, ' And more chilli.');
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(field).toHaveValue('Less salt next time.');
    await user.tab();
    expect(onChange).not.toHaveBeenCalled();
});

it('shows its photos, and asks a guest for an account to add one', async () => {
    const gate = vi.fn(() => true);
    const user = userEvent.setup();
    render(
        <AccountGateContext value={gate}>
            <MealNote
                entry={{ ...entry, photoUrls: ['https://example.test/a.jpg'] }}
                onChange={vi.fn(async () => {})}
            />
        </AccountGateContext>,
    );
    expect(
        screen.getByRole('button', { name: 'View photo 1 of Pumpkin curry' }),
    ).toBeInTheDocument();
    await user.click(
        screen.getByRole('button', { name: 'Add photos of Pumpkin curry' }),
    );
    expect(gate).toHaveBeenCalled();
});

it('keeps a shared day’s notes on the page', async () => {
    const journal = pageJournal([entry]);
    await journal.updateNote('meal-1', { note: '  Yum  ' });
    await journal.updateNote('meal-1', {
        photoUrls: ['https://example.test/a.jpg'],
    });
    expect(journal.entries()[0]).toMatchObject({
        note: 'Yum',
        photoUrls: ['https://example.test/a.jpg'],
    });
    await journal.updateNote('meal-1', { note: '', photoUrls: [] });
    expect(journal.entries()[0]).not.toHaveProperty('note', expect.anything());
    expect(journal.entries()[0].photoUrls).toBeUndefined();
});

it('never shows a new photo twice while it saves', async () => {
    vi.mocked(preparePhoto).mockImplementation(async (file) => file);
    vi.mocked(uploadPhoto).mockResolvedValue('https://example.test/new.jpg');
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
    let finishSaving = () => {};
    function Note() {
        const [shown, setShown] = useState(entry);
        return (
            <MealNote
                entry={shown}
                onChange={(change) => {
                    // As MyJournal: shown at once, saved later.
                    setShown((current) => ({ ...current, ...change }));
                    return new Promise((resolve) => {
                        finishSaving = resolve;
                    });
                }}
            />
        );
    }
    const { container } = render(<Note />);
    const input =
        container.querySelector<HTMLInputElement>('input[type=file]')!;
    fireEvent.change(input, {
        target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] },
    });
    await screen.findByRole('button', {
        name: 'View photo 1 of Pumpkin curry',
    });
    // Saving: the photo once, no preview left beside it.
    expect(container.querySelectorAll('.journal-meal-note-photo')).toHaveLength(
        1,
    );
    await act(async () => finishSaving());
});
