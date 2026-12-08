import { supabase } from '../lib/supabase';
import type { Allowance, Plan } from '../../shared/plus';
import { previewedMembership } from '../plus/plusPreview';
import { apiHeaders } from './apiHeaders';

/** A Meal Maker Plus subscription, as Stripe's webhook last recorded it. */
export type Membership = {
    status: string;
    plan: Plan | null;
    /** When the trial or paid period ends (and renews, unless cancelled). */
    currentPeriodEnd?: string;
    cancelAtPeriodEnd: boolean;
};

/** The signed-in person's membership; none until they first subscribe. */
export async function getMembership(): Promise<Membership | null> {
    const preview = previewedMembership();
    if (preview !== undefined) return preview;
    const { data, error } = await supabase
        .from('memberships')
        .select('status, plan, current_period_end, cancel_at_period_end')
        .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
        status: data.status,
        plan: data.plan,
        currentPeriodEnd: data.current_period_end ?? undefined,
        cancelAtPeriodEnd: data.cancel_at_period_end,
    };
}

/** The account's meals and scans since `since` (times in ms), by kind. */
export async function getRecentUses(
    since: Date,
): Promise<Record<Allowance, number[]>> {
    const { data, error } = await supabase
        .from('plus_usage')
        .select('kind, used_at')
        .gte('used_at', since.toISOString())
        .order('used_at');
    if (error) throw error;
    const uses: Record<Allowance, number[]> = { meal: [], scan: [] };
    for (const row of data ?? [])
        uses[row.kind as Allowance]?.push(Date.parse(row.used_at));
    return uses;
}

/**
 * Asks the server for a Stripe page (Checkout or the portal) and opens it in
 * a new tab, opened inside the tap (browsers block it later) and pointed at
 * the page once its address arrives; this tab if the browser refused one.
 */
async function goToStripe(path: string, body: object) {
    const tab = window.open('', '_blank');
    try {
        const headers = await apiHeaders();
        if (!headers.Authorization) throw new Error('Please log in again.');
        const response = await fetch(path, {
            method: 'POST',
            headers,
            body: JSON.stringify(body),
        });
        const result = (await response.json().catch(() => ({}))) as {
            url?: string;
            message?: string;
        };
        if (!response.ok || !result.url)
            throw new Error(
                result.message || 'Something went wrong. Try again.',
            );
        if (tab) {
            tab.opener = null;
            tab.location.href = result.url;
        } else window.location.assign(result.url);
    } catch (error) {
        tab?.close();
        throw error;
    }
}

/**
 * Opens Stripe Checkout for Plus (7 days free the first time) in a new tab;
 * this tab picks up the membership when it is shown again.
 */
export function startPlusCheckout(plan: Plan) {
    return goToStripe('/api/billing-checkout', { plan });
}

/**
 * Opens Stripe's portal to change plan or card, or cancel, in a new tab
 * (the app reloads the membership when it is shown again).
 */
export function openPlusPortal() {
    return goToStripe('/api/billing-portal', {});
}
