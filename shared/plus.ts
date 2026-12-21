/**
 * Meal Maker Plus rules both sides agree on: the plans, the first
 * subscription's free week, and which Stripe statuses count as Plus (a
 * payment being retried keeps it for now).
 */
export type Plan = 'monthly' | 'yearly';

/**
 * How Meal Maker is paid for, switched from Profile by the app's owner
 * (`app_settings.payment_model`): donations (everything free for everyone,
 * with an optional tip jar) or Plus (free weekly limits and the
 * subscription). Donations when the setting can't be read.
 */
export type PaymentModel = 'donations' | 'plus';
export const DEFAULT_PAYMENT_MODEL: PaymentModel = 'donations';
export const isPaymentModel = (value: unknown): value is PaymentModel =>
    value === 'donations' || value === 'plus';
export const PLUS_TRIAL_DAYS = 7;
export const PLUS_STATUSES: ReadonlySet<string> = new Set([
    'trialing',
    'active',
    'past_due',
]);

/** Free uses a week (the last 7 days): meal plans made, and photo or label scans. */
export const FREE_PER_WEEK = { meal: 5, scan: 5 } as const;
export type Allowance = keyof typeof FREE_PER_WEEK;
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
