import type Stripe from 'stripe';
import { describe, expect, it } from 'vitest';
import { membershipRow, siteOrigin } from './billing.ts';

function subscription(
    change: Partial<Stripe.Subscription> = {},
): Stripe.Subscription {
    return {
        id: 'sub_1',
        status: 'trialing',
        customer: 'cus_1',
        cancel_at_period_end: false,
        trial_end: null,
        metadata: { user_id: 'user-1' },
        items: {
            data: [
                {
                    current_period_end: 1_800_000_000,
                    price: { recurring: { interval: 'year' } },
                },
            ],
        },
        ...change,
    } as unknown as Stripe.Subscription;
}

describe('membershipRow', () => {
    it('records a subscription for the person who started it', () => {
        const now = new Date('2026-12-06T00:00:00Z');
        expect(membershipRow(subscription(), now)).toEqual({
            user_id: 'user-1',
            status: 'trialing',
            plan: 'yearly',
            current_period_end: new Date(1_800_000_000 * 1000).toISOString(),
            cancel_at_period_end: false,
            stripe_customer_id: 'cus_1',
            stripe_subscription_id: 'sub_1',
            updated_at: now.toISOString(),
        });
    });

    it('reads monthly plans, expanded customers and cancellations', () => {
        const row = membershipRow(
            subscription({
                status: 'active',
                cancel_at_period_end: true,
                customer: { id: 'cus_2' } as Stripe.Customer,
                items: {
                    data: [{ price: { recurring: { interval: 'month' } } }],
                } as unknown as Stripe.Subscription['items'],
            }),
        );
        expect(row).toMatchObject({
            plan: 'monthly',
            cancel_at_period_end: true,
            stripe_customer_id: 'cus_2',
            current_period_end: null,
        });
    });

    it('reads a cancellation the portal records as a date', () => {
        expect(
            membershipRow(subscription({ cancel_at: 1_820_000_000 })),
        ).toMatchObject({
            cancel_at_period_end: true,
            current_period_end: new Date(1_820_000_000 * 1000).toISOString(),
        });
    });

    it('ignores subscriptions not started from the app', () => {
        expect(membershipRow(subscription({ metadata: {} }))).toBeUndefined();
    });
});

describe('siteOrigin', () => {
    it('sends people back to the site they came from', () => {
        expect(siteOrigin({ origin: 'https://mealmaker.me' })).toBe(
            'https://mealmaker.me',
        );
        expect(
            siteOrigin({
                host: 'meal-maker-dev.vercel.app',
                'x-forwarded-proto': 'https',
            }),
        ).toBe('https://meal-maker-dev.vercel.app');
        expect(siteOrigin({ origin: 'null', host: 'localhost:5173' })).toBe(
            'https://localhost:5173',
        );
    });
});
