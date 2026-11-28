import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import SharedPage from './SharedPage';
import { getShared } from './services/shareService';

vi.mock('./services/shareService', () => ({ getShared: vi.fn() }));

const oats = {
    name: 'Rolled oats',
    weight: 50,
    caloriesPer100g: 380,
    proteinPer100g: 13,
    carbohydratePer100g: 66,
    fatPer100g: 7,
};

beforeEach(() => {
    vi.mocked(getShared).mockReset();
});

it('shows a shared day to anyone, with nothing to edit', async () => {
    vi.mocked(getShared).mockResolvedValue({
        kind: 'day',
        day: '2026-11-27',
        entries: [
            {
                id: 'entry-1',
                eatenAt: '2026-11-27T00:00:00Z',
                mealName: 'Breakfast',
                ingredients: [oats],
            },
        ],
    });
    render(<SharedPage id="share-1" />);

    // Laid out as My Diary: the day, its tabs, and each meal open.
    expect(
        await screen.findByRole('heading', { name: 'My Diary' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Meals' })).toHaveAttribute(
        'aria-selected',
        'true',
    );
    expect(
        screen.getByRole('button', { name: 'Meal 1, Breakfast' }),
    ).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('group', { name: 'Meal total' })).toHaveTextContent(
        '190 kcal',
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Food List' }));
    expect(
        within(
            screen.getByRole('list', { name: 'Foods for the day' }),
        ).getByText('Rolled oats'),
    ).toBeInTheDocument();
    expect(
        screen.queryByRole('button', { name: /add|edit|delete/i }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Try/ })[0]).toHaveAttribute(
        'href',
        '/',
    );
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
