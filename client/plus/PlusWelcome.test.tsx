import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, expect, it, vi } from 'vitest';
import PlusWelcome from './PlusWelcome';

beforeAll(() => {
    HTMLDialogElement.prototype.showModal ??= function (
        this: HTMLDialogElement,
    ) {
        this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
        this.open = false;
    };
});

it('welcomes a new member with what Plus unlocks', async () => {
    const onStart = vi.fn();
    render(<PlusWelcome onStart={onStart} onClose={vi.fn()} />);
    expect(
        screen.getByRole('heading', { name: 'You’re Plus now!' }),
    ).toBeInTheDocument();
    expect(
        screen.getByText('Unlimited meal ideas for your goals'),
    ).toBeInTheDocument();
    expect(
        screen.getByText('Weekly Report of your calorie and macro trends'),
    ).toBeInTheDocument();
    await userEvent.click(
        screen.getByRole('button', { name: 'Start cooking' }),
    );
    await vi.waitFor(() => expect(onStart).toHaveBeenCalled());
});
