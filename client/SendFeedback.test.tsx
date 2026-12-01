import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import SendFeedback from './SendFeedback';
import SupportMealMaker from './SupportMealMaker';
import { sendFeedback } from './services/feedbackService';

vi.mock('./services/feedbackService', () => ({
    MAX_FEEDBACK_PHOTOS: 6,
    sendFeedback: vi.fn(),
}));
vi.mock('./services/photoService', () => ({
    preparePhoto: vi.fn(async (file: Blob) => file),
    uploadPhoto: vi.fn(async () => 'https://photos.test/1.jpg'),
}));
vi.mock('./auth/useAuth', () => ({
    useAuth: () => ({ user: { id: 'me', email: 'me@example.test' } }),
}));

it('sends feedback, thanks the person, and points to Support', async () => {
    vi.mocked(sendFeedback).mockResolvedValue();
    const onOpenSupport = vi.fn();
    const user = userEvent.setup();
    render(<SendFeedback onOpenSupport={onOpenSupport} />);
    const send = screen.getByRole('button', { name: 'Send Feedback' });
    expect(send).toBeDisabled();
    await user.type(
        screen.getByRole('textbox', { name: 'Your feedback' }),
        'The scale is off',
    );
    await user.click(send);
    expect(sendFeedback).toHaveBeenCalledWith(
        'The scale is off',
        'me@example.test',
        [],
    );
    expect(
        await screen.findByRole('heading', { name: 'Thank you!' }),
    ).toBeInTheDocument();
    await user.click(
        screen.getByRole('button', { name: /Enjoying Meal Maker/ }),
    );
    expect(onOpenSupport).toHaveBeenCalled();
});

it('keeps the message when it could not be sent', async () => {
    vi.mocked(sendFeedback).mockRejectedValue(new Error('offline'));
    const user = userEvent.setup();
    render(<SendFeedback />);
    const box = screen.getByRole('textbox', { name: 'Your feedback' });
    await user.type(box, 'Dark mode please');
    await user.click(screen.getByRole('button', { name: 'Send Feedback' }));
    expect(
        await screen.findByText(
            'Could not send your feedback. Please try again.',
        ),
    ).toBeInTheDocument();
    expect(box).toHaveValue('Dark mode please');
});

it('lists each amount with its Stripe link, opened in a new tab', () => {
    render(<SupportMealMaker />);
    expect(
        screen.getByRole('heading', {
            name: 'Want Meal Maker on your phone?',
        }),
    ).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Supporter.*\$5/ });
    expect(link.getAttribute('href')).toMatch(/^https:\/\/buy\.stripe\.com\//);
    expect(link).toHaveAttribute('target', '_blank');
});

it('sends attached photos once they are uploaded', async () => {
    vi.mocked(sendFeedback).mockResolvedValue();
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
    const user = userEvent.setup();
    const { container } = render(<SendFeedback />);
    await user.type(
        screen.getByRole('textbox', { name: 'Your feedback' }),
        'See this',
    );
    const input =
        container.querySelector<HTMLInputElement>('input[type=file]')!;
    await user.upload(
        input,
        new File(['x'], 'shot.png', { type: 'image/png' }),
    );
    expect(
        await screen.findByRole('button', { name: 'Remove photo 1' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send Feedback' }));
    expect(sendFeedback).toHaveBeenLastCalledWith(
        'See this',
        'me@example.test',
        ['https://photos.test/1.jpg'],
    );
});
