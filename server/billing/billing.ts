import Stripe from 'stripe';
import {
    PLUS_STATUSES,
    PLUS_TRIAL_DAYS,
    type Plan,
} from '../../shared/plus.js';
import { admin, env, userOf } from './account.js';
import { paymentModel } from './paymentModel.js';

/**
 * Meal Maker Plus, sold through Stripe: Checkout starts a subscription
 * (7 days free the first time), Stripe's customer portal manages it, and
 * Stripe's webhook keeps each person's row in `memberships` up to date,
 * which the app reads (RLS lets people read only their own row; only this
 * server, with the service role key, writes it).
 *
 * Needs STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_MONTHLY,
 * STRIPE_PRICE_YEARLY and SUPABASE_SERVICE_ROLE_KEY (see account.ts); the Supabase URL is
 * SUPABASE_URL or the app's VITE_SUPABASE_URL.
 */

type Result = { status: number; body: Record<string, unknown> };

/**
 * Runs a billing request, turning anything unexpected into a logged 500
 * with a message people can read, so each route only forwards the result.
 */
async function answer(
    failure: string,
    message: string,
    run: () => Promise<Result>,
): Promise<Result> {
    try {
        return await run();
    } catch (error) {
        console.error(failure, error);
        return { status: 500, body: { message } };
    }
}

let stripeClient: Stripe | undefined;
function stripe() {
    stripeClient ??= new Stripe(env('STRIPE_SECRET_KEY'));
    return stripeClient;
}

type MembershipRow = {
    user_id: string;
    status: string;
    plan: Plan | null;
    current_period_end: string | null;
    cancel_at_period_end: boolean;
    stripe_customer_id: string;
    stripe_subscription_id: string;
    updated_at: string;
};

async function membershipOf(userId: string) {
    const { data, error } = await admin()
        .from('memberships')
        .select('status, stripe_customer_id')
        .eq('user_id', userId)
        .maybeSingle();
    if (error) throw error;
    return data as Pick<MembershipRow, 'status' | 'stripe_customer_id'> | null;
}

const signInAgain: Result = {
    status: 401,
    body: { message: 'Please log in again.' },
};

/** Starts Stripe Checkout for a plan; the trial is for a first subscription only. */
export async function handleCheckout(
    authorization: string | string[] | undefined,
    input: unknown,
    origin: string,
): Promise<Result> {
    return answer('Plus checkout failed:', 'Could not start checkout.', () =>
        checkout(authorization, input, origin),
    );
}

async function checkout(
    authorization: string | string[] | undefined,
    input: unknown,
    origin: string,
): Promise<Result> {
    const plan = (input as { plan?: unknown } | null)?.plan;
    if (plan !== 'monthly' && plan !== 'yearly')
        return { status: 400, body: { message: 'Choose a plan.' } };
    if ((await paymentModel()) !== 'plus')
        return {
            status: 409,
            body: { message: 'Meal Maker Plus isn’t offered right now.' },
        };
    const user = await userOf(authorization);
    if (!user) return signInAgain;
    const existing = await membershipOf(user.id);
    if (existing && PLUS_STATUSES.has(existing.status))
        return {
            status: 409,
            body: { message: 'You’re already a Plus member.' },
        };
    const session = await stripe().checkout.sessions.create({
        mode: 'subscription',
        line_items: [
            {
                price: env(
                    plan === 'yearly'
                        ? 'STRIPE_PRICE_YEARLY'
                        : 'STRIPE_PRICE_MONTHLY',
                ),
                quantity: 1,
            },
        ],
        client_reference_id: user.id,
        ...(existing?.stripe_customer_id
            ? { customer: existing.stripe_customer_id }
            : { customer_email: user.email }),
        subscription_data: {
            metadata: { user_id: user.id },
            ...(existing ? {} : { trial_period_days: PLUS_TRIAL_DAYS }),
        },
        allow_promotion_codes: true,
        success_url: `${origin}/plus?plus=welcome`,
        cancel_url: `${origin}/plus`,
    });
    return { status: 200, body: { url: session.url } };
}

/** Opens Stripe's customer portal: change plan, card or cancel. */
export async function handlePortal(
    authorization: string | string[] | undefined,
    origin: string,
): Promise<Result> {
    return answer(
        'Plus billing portal failed:',
        'Could not open your subscription.',
        () => portal(authorization, origin),
    );
}

async function portal(
    authorization: string | string[] | undefined,
    origin: string,
): Promise<Result> {
    const user = await userOf(authorization);
    if (!user) return signInAgain;
    const customer = (await membershipOf(user.id))?.stripe_customer_id;
    if (!customer)
        return {
            status: 404,
            body: { message: 'No Plus membership to manage.' },
        };
    const session = await stripe().billingPortal.sessions.create({
        customer,
        return_url: `${origin}/plus`,
    });
    return { status: 200, body: { url: session.url } };
}

/** A subscription as its person's `memberships` row (none without one). */
export function membershipRow(
    subscription: Stripe.Subscription,
    now = new Date(),
): MembershipRow | undefined {
    const userId = subscription.metadata?.user_id;
    if (!userId) return undefined;
    const item = subscription.items.data[0];
    // Cancelling in the portal sets `cancel_at` (newer API versions) or
    // `cancel_at_period_end`; either way Plus ends on that date.
    const cancelAt = subscription.cancel_at;
    const periodEnd =
        cancelAt ?? item?.current_period_end ?? subscription.trial_end;
    return {
        user_id: userId,
        status: subscription.status,
        plan: item?.price.recurring?.interval === 'year' ? 'yearly' : 'monthly',
        current_period_end: periodEnd
            ? new Date(periodEnd * 1000).toISOString()
            : null,
        cancel_at_period_end:
            subscription.cancel_at_period_end || cancelAt != null,
        stripe_customer_id:
            typeof subscription.customer === 'string'
                ? subscription.customer
                : subscription.customer.id,
        stripe_subscription_id: subscription.id,
        updated_at: now.toISOString(),
    };
}

/** Stripe's webhook: records each subscription change in `memberships`. */
export async function handleStripeWebhook(
    rawBody: string | Buffer,
    signature: string | string[] | undefined,
): Promise<Result> {
    return answer(
        'Stripe webhook failed:',
        'Could not record the change.',
        () => recordWebhook(rawBody, signature),
    );
}

async function recordWebhook(
    rawBody: string | Buffer,
    signature: string | string[] | undefined,
): Promise<Result> {
    let event: Stripe.Event;
    try {
        event = stripe().webhooks.constructEvent(
            rawBody,
            typeof signature === 'string' ? signature : '',
            env('STRIPE_WEBHOOK_SECRET'),
        );
    } catch {
        return { status: 400, body: { message: 'Invalid signature.' } };
    }
    if (
        event.type === 'customer.subscription.created' ||
        event.type === 'customer.subscription.updated' ||
        event.type === 'customer.subscription.deleted'
    ) {
        const row = membershipRow(event.data.object);
        if (row) {
            const query =
                event.type === 'customer.subscription.deleted'
                    ? // An ended subscription only ends the membership it
                      // is, never a newer one started since.
                      admin()
                          .from('memberships')
                          .update(row)
                          .eq('user_id', row.user_id)
                          .eq(
                              'stripe_subscription_id',
                              row.stripe_subscription_id,
                          )
                    : admin().from('memberships').upsert(row);
            const { error } = await query;
            if (error) throw error;
        }
    }
    return { status: 200, body: { received: true } };
}

/** Where Stripe should send people back to: this site. */
export function siteOrigin(headers: {
    origin?: string | string[];
    host?: string | string[];
    'x-forwarded-proto'?: string | string[];
}) {
    const origin = typeof headers.origin === 'string' ? headers.origin : '';
    if (/^https?:\/\/[^/]+$/.test(origin)) return origin;
    const proto =
        typeof headers['x-forwarded-proto'] === 'string'
            ? headers['x-forwarded-proto']
            : 'https';
    return `${proto}://${String(headers.host)}`;
}
