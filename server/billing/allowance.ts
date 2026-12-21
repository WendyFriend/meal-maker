import {
    FREE_PER_WEEK,
    PLUS_STATUSES,
    WEEK_MS,
    type Allowance,
} from '../../shared/plus.js';
import { admin, userOf } from './account.js';
import { paymentModel } from './paymentModel.js';

type Answer = { status: number; body: unknown };

/** What the app shows when a free allowance has run out. */
export type PlusLimitBody = { message: string; plusLimit: Allowance };

/**
 * The free weekly allowance, kept on the server so it follows the account
 * and can't be skipped: for a signed-in free account, a meal plan or scan
 * goes ahead only while this week's uses (in `plus_usage`) are under the
 * limit, and one that worked is counted there. Plus members are never
 * counted. Guests (no sign-in) are counted on their device by the app.
 * Only while Meal Maker is paid for by Plus (see `paymentModel`).
 * If the account can't be checked (no service key, database down), the
 * request goes ahead uncounted rather than failing.
 */
export async function withAllowance<T extends Answer>(
    kind: Allowance,
    authorization: string | string[] | undefined,
    run: () => Promise<T>,
): Promise<T | { status: 402; body: PlusLimitBody }> {
    // On donations everything is free: nothing is checked or counted.
    if ((await paymentModel()) !== 'plus') return run();
    let userId: string | undefined;
    try {
        const user = await userOf(authorization);
        if (user && !(await isPlus(user.id))) {
            if ((await usesThisWeek(user.id, kind)) >= FREE_PER_WEEK[kind])
                return {
                    status: 402,
                    body: {
                        message:
                            kind === 'meal'
                                ? 'You’ve made this week’s free meals.'
                                : 'You’ve used this week’s free scans.',
                        plusLimit: kind,
                    },
                };
            userId = user.id;
        }
    } catch (error) {
        console.error('Could not check the free allowance:', error);
    }
    const result = await run();
    if (userId && result.status >= 200 && result.status < 300) {
        const { error } = await admin()
            .from('plus_usage')
            .insert({ user_id: userId, kind });
        if (error) console.error('Could not count a free use:', error);
    }
    return result;
}

async function isPlus(userId: string) {
    const { data, error } = await admin()
        .from('memberships')
        .select('status')
        .eq('user_id', userId)
        .maybeSingle();
    if (error) throw error;
    return Boolean(data && PLUS_STATUSES.has(data.status as string));
}

async function usesThisWeek(userId: string, kind: Allowance) {
    const { count, error } = await admin()
        .from('plus_usage')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('kind', kind)
        .gte('used_at', new Date(Date.now() - WEEK_MS).toISOString());
    if (error) throw error;
    return count ?? 0;
}
