import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import PhotoPicker from '../components/PhotoPicker';
import {
    FREE_PER_WEEK,
    allowanceLeft,
    allowanceReturns,
    canUse,
    closePlusPrompt,
    loadPlusUses,
    plusLimitReached,
    markTrialReminded,
    membershipLabel,
    plusNotice,
    recordUse,
    setPaymentModel,
    setPlusAccount,
    usePlus,
    usePlusPrompt,
} from './plus';

const prepared = new Blob(['jpeg'], { type: 'image/jpeg' });
vi.mock('../services/photoService', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../services/photoService')>()),
    preparePhoto: vi.fn(async () => prepared),
}));

const service = vi.hoisted(() => ({
    getRecentUses: vi.fn(async () => ({ meal: [] as number[], scan: [] })),
}));
vi.mock('../services/membershipService', () => service);

const DAY = 24 * 60 * 60 * 1000;
const member = {
    status: 'trialing',
    plan: 'yearly' as const,
    cancelAtPeriodEnd: false,
};

beforeEach(() => {
    localStorage.clear();
    setPaymentModel('plus');
    closePlusPrompt();
    setPlusAccount(null, null);
    setPlusAccount('someone', null);
    URL.createObjectURL = vi.fn(() => 'blob:preview');
});

/** Runs canUse inside act, as it may open the prompt. */
function tryUse(kind: 'meal' | 'scan') {
    let allowed = false;
    act(() => {
        allowed = canUse(kind);
    });
    return allowed;
}

function Prompt() {
    return <p>prompt: {usePlusPrompt() ?? 'none'}</p>;
}

it('gives free accounts a few uses a week, then the Plus prompt', () => {
    render(<Prompt />);
    const now = Date.now();
    for (let use = 0; use < FREE_PER_WEEK.scan; use++) {
        expect(tryUse('scan')).toBe(true);
        recordUse('scan', now - use * 1000);
    }
    expect(allowanceLeft('scan')).toBe(0);
    expect(tryUse('scan')).toBe(false);
    expect(screen.getByText('prompt: scan')).toBeInTheDocument();
    // Meals are counted apart from scans.
    expect(allowanceLeft('meal')).toBe(FREE_PER_WEEK.meal);
});

it('brings each use back a week after it, counted per account', () => {
    const now = Date.now();
    recordUse('meal', now - 8 * DAY);
    recordUse('meal', now - 2 * DAY);
    expect(allowanceLeft('meal', now)).toBe(FREE_PER_WEEK.meal - 1);
    expect(allowanceReturns('meal', now)?.getTime()).toBe(now + 5 * DAY);
    setPlusAccount('someone else', null);
    expect(allowanceLeft('meal', now)).toBe(FREE_PER_WEEK.meal);
});

it('loads the account’s uses from any device', async () => {
    const now = Date.now();
    service.getRecentUses.mockResolvedValueOnce({
        meal: [now - DAY, now - 2 * DAY],
        scan: [],
    });
    await loadPlusUses(now);
    expect(allowanceLeft('meal', now)).toBe(FREE_PER_WEEK.meal - 2);
    // A guest's uses stay on the device instead.
    setPlusAccount(null, null);
    recordUse('scan', now);
    expect(allowanceLeft('scan', now)).toBe(FREE_PER_WEEK.scan - 1);
});

it('limits nobody on donations, members or not', async () => {
    setPaymentModel('donations');
    for (let use = 0; use < FREE_PER_WEEK.meal + 2; use++) {
        expect(tryUse('meal')).toBe(true);
        recordUse('meal');
    }
    expect(allowanceLeft('meal')).toBe(Infinity);
    function Unlimited() {
        return <p>{usePlus().unlimited ? 'unlimited' : 'limited'}</p>;
    }
    const { unmount } = render(<Unlimited />);
    expect(screen.getByText('unlimited')).toBeInTheDocument();
    act(() => setPaymentModel('plus'));
    expect(screen.getByText('limited')).toBeInTheDocument();
    unmount();
    // Remembered on the device for the next opening.
    expect(localStorage.getItem('meal-maker-payment-model')).toBe('plus');
});

it('opens the Plus prompt when the server says the week’s uses are gone', () => {
    expect(plusLimitReached(500, { plusLimit: 'scan' })).toBe(false);
    expect(plusLimitReached(402, { message: 'No' })).toBe(false);
    expect(plusLimitReached(402, { plusLimit: 'scan' })).toBe(true);
    expect(service.getRecentUses).toHaveBeenCalled();
});

it('never limits or counts a member', () => {
    setPlusAccount('someone', member);
    for (let use = 0; use < 10; use++) {
        expect(canUse('meal')).toBe(true);
        recordUse('meal');
    }
    setPlusAccount('someone', null);
    expect(allowanceLeft('meal')).toBe(FREE_PER_WEEK.meal);
});

it('shows a member as Plus from the first moment of the next visit', () => {
    setPlusAccount('someone', member);
    setPlusAccount(null, null);
    // Opening the app again: the membership has not loaded yet.
    setPlusAccount('someone');
    expect(allowanceLeft('meal')).toBe(Infinity);
    setPlusAccount('someone', null);
    setPlusAccount(null, null);
    setPlusAccount('someone');
    expect(allowanceLeft('meal')).toBe(FREE_PER_WEEK.meal);
});

it('leaves the membership unknown on a new device until it loads', () => {
    function Known() {
        return <p>known: {String(usePlus().known)}</p>;
    }
    setPlusAccount(null, null);
    render(<Known />);
    act(() => setPlusAccount('new device'));
    expect(screen.getByText('known: false')).toBeTruthy();
    act(() => setPlusAccount('new device', member));
    expect(screen.getByText('known: true')).toBeTruthy();
    expect(allowanceLeft('meal')).toBe(Infinity);
});

it('keeps one photo on a free account, and tells about Plus for more', async () => {
    const actions = { add: vi.fn(async () => undefined), change: vi.fn() };
    const { container, rerender } = render(
        <>
            <PhotoPicker label="recipe" photos={{}} actions={actions} />
            <Prompt />
        </>,
    );
    const input = container.querySelector<HTMLInputElement>(
        'input[type="file"]:not([capture])',
    )!;
    expect(input.multiple).toBe(false);
    await act(async () =>
        fireEvent.change(input, {
            target: {
                files: [new File(['a'], 'a.jpg'), new File(['b'], 'b.jpg')],
            },
        }),
    );
    expect(actions.add).toHaveBeenCalledWith([prepared]);

    rerender(
        <>
            <PhotoPicker
                label="recipe"
                photos={{ photoUrl: 'https://x/a.jpg' }}
                actions={actions}
            />
            <Prompt />
        </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add recipe photo' }));
    expect(screen.getByText('prompt: photos')).toBeInTheDocument();
});

const membership = (
    status: string,
    currentPeriodEnd: string,
    cancelAtPeriodEnd = false,
) => ({ status, plan: 'yearly' as const, currentPeriodEnd, cancelAtPeriodEnd });

it('tells where a membership stands, as Spotify’s account page', () => {
    const end = '2026-12-14T00:00:00Z';
    expect(membershipLabel(null)).toBe('Try free');
    expect(membershipLabel(membership('trialing', end))).toBe(
        'Free until 14 Dec',
    );
    expect(membershipLabel(membership('trialing', end, true))).toBe(
        'Ends 14 Dec',
    );
    expect(membershipLabel(membership('active', end))).toBe('Member');
    expect(membershipLabel(membership('active', end, true))).toBe(
        'Ends 14 Dec',
    );
    expect(membershipLabel(membership('past_due', end))).toBe('Payment failed');
    expect(membershipLabel(membership('canceled', end))).toBe('Rejoin');
});

it('reminds once, two days before the free week ends', () => {
    const now = Date.parse('2026-12-12T00:00:00Z');
    const soon = new Date(now + DAY).toISOString();
    const later = new Date(now + 4 * DAY).toISOString();
    expect(
        plusNotice('me', membership('trialing', later), now),
    ).toBeUndefined();
    expect(
        plusNotice('me', membership('trialing', soon, true), now),
    ).toBeUndefined();
    expect(plusNotice('me', membership('trialing', soon), now)).toEqual({
        kind: 'trial-ending',
        ends: soon,
    });
    markTrialReminded('me', soon);
    expect(plusNotice('me', membership('trialing', soon), now)).toBeUndefined();
    expect(plusNotice('me', membership('past_due', soon), now)?.kind).toBe(
        'past-due',
    );
});
