import type { Membership } from '../services/membershipService';

/**
 * Review links for each membership state, off the live site only:
 * `/plus?plus-preview=trial` (none, trial, trial-ending, trial-cancelled,
 * active, cancelled, past-due, ended) shows that membership everywhere for
 * this tab, reloads included (`?plus-preview=off` ends it), on the Plus
 * page, Profile's row and the opening notice, without Stripe (read by
 * `getMembership`).
 */
const DAY_MS = 24 * 60 * 60 * 1000;
const PREVIEWS: Record<string, () => Membership | null> = {
    none: () => null,
    trial: () => previewMembership('trialing', 5),
    'trial-ending': () => previewMembership('trialing', 1),
    'trial-cancelled': () => previewMembership('trialing', 5, true),
    active: () => previewMembership('active', 200),
    cancelled: () => previewMembership('active', 20, true),
    'past-due': () => previewMembership('past_due', 3),
    ended: () => previewMembership('canceled', -10, true),
};

function previewMembership(
    status: string,
    days: number,
    cancelAtPeriodEnd = false,
): Membership {
    return {
        status,
        plan: 'yearly',
        currentPeriodEnd: new Date(Date.now() + days * DAY_MS).toISOString(),
        cancelAtPeriodEnd,
    };
}

/** The state being previewed in this tab (kept through reloads), if any. */
export const plusPreview = (() => {
    if (typeof window === 'undefined') return undefined;
    if (/(^|\.)mealmaker\.me$/.test(window.location.hostname)) return undefined;
    const key = 'meal-maker-plus-preview';
    const asked = new URL(window.location.href).searchParams.get(
        'plus-preview',
    );
    try {
        if (asked === 'off') sessionStorage.removeItem(key);
        else if (asked && asked in PREVIEWS) sessionStorage.setItem(key, asked);
        const name = sessionStorage.getItem(key);
        return name && name in PREVIEWS ? name : undefined;
    } catch {
        return asked && asked in PREVIEWS ? asked : undefined;
    }
})();

/** The previewed membership, read in place of the account's. */
export function previewedMembership() {
    return plusPreview ? PREVIEWS[plusPreview]() : undefined;
}
