import {
    DEFAULT_PAYMENT_MODEL,
    isPaymentModel,
    type PaymentModel,
} from '../../shared/plus.js';
import { admin } from './account.js';

const CACHE_MS = 60_000;
let cached: { model: PaymentModel; at: number } | undefined;

/**
 * How Meal Maker is paid for right now (`app_settings`, switched from
 * Profile by its owner), read at most once a minute. Donations when it
 * can't be read (no table yet, no service key), so nobody is ever limited
 * by a setting that failed to load.
 */
export async function paymentModel(now = Date.now()): Promise<PaymentModel> {
    if (cached && now - cached.at < CACHE_MS) return cached.model;
    let model = DEFAULT_PAYMENT_MODEL;
    try {
        const { data, error } = await admin()
            .from('app_settings')
            .select('payment_model')
            .maybeSingle();
        if (error) throw error;
        if (isPaymentModel(data?.payment_model)) model = data.payment_model;
    } catch (error) {
        console.error('Could not read the payment model:', error);
    }
    cached = { model, at: now };
    return model;
}

/** Forgets the cached setting (tests). */
export function clearPaymentModelCache() {
    cached = undefined;
}
