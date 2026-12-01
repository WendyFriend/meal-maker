import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import SiteFooter from './SiteFooter';

it('opens Support and other pages from the footer', async () => {
    const onNavigate = vi.fn();
    render(<SiteFooter onNavigate={onNavigate} />);

    expect(
        screen.getAllByRole('heading').map((heading) => heading.textContent),
    ).toEqual(['Support', 'Explore', 'Account']);
    await userEvent.click(
        screen.getByRole('button', { name: 'Send Feedback' }),
    );
    await userEvent.click(
        screen.getByRole('button', { name: 'Support Meal Maker' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'My Recipes' }));
    expect(onNavigate.mock.calls.map(([page]) => page)).toEqual([
        'feedback',
        'support',
        'my-recipes',
    ]);
    expect(screen.getByRole('contentinfo')).toHaveTextContent(
        /© \d{4} Meal Maker/,
    );
});
