import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import SendFeedback from './SendFeedback';
import { sendFeedback } from './services/feedbackService';

vi.mock('./services/feedbackService', () => ({
    MAX_FEEDBACK_PHOTOS: 6,
    sendFeedback: vi.fn(),
}));
vi.mock('./services/photoService', () => ({
    preparePhoto: vi.fn(async (file: Blob) => file),
    uploadPhoto: vi.fn(async () => 'https://photos.test/1.jpg'),
}));
const auth = vi.hoisted(() => ({
    user: { id: 'me', email: 'me@example.test' } as {
        id: string;
        email: string;
    } | null,
}));
vi.mock('./auth/useAuth', () => ({ useAuth: () => auth }));

it('sends feedback and thanks the person', async () => {
    vi.mocked(sendFeedback).mockResolvedValue();
    const user = userEvent.setup();
    render(<SendFeedback />);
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

it('lets a guest send feedback, with an email to reply to and no photos', async () => {
    auth.user = null;
    vi.mocked(sendFeedback).mockResolvedValue();
    const user = userEvent.setup();
    render(<SendFeedback />);
    expect(
        screen.queryByRole('button', { name: 'Add photos' }),
    ).not.toBeInTheDocument();
    await user.type(
        screen.getByRole('textbox', { name: 'Your feedback' }),
        'Love it',
    );
    await user.type(
        screen.getByRole('textbox', { name: 'Your email (optional)' }),
        ' guest@example.test ',
    );
    await user.click(screen.getByRole('button', { name: 'Send Feedback' }));
    expect(sendFeedback).toHaveBeenCalledWith(
        'Love it',
        'guest@example.test',
        [],
    );
    auth.user = { id: 'me', email: 'me@example.test' };
});
