import { supabase } from '../lib/supabase';
import { isPaymentModel, type PaymentModel } from '../../shared/plus';

/**
 * App-wide settings (`app_settings`, one row anyone can read), changed only
 * by the accounts in `app_admins`: for now, how Meal Maker is paid for.
 */

/** The payment model, or undefined when it can't be read (no table yet). */
export async function getPaymentModel(): Promise<PaymentModel | undefined> {
    const { data, error } = await supabase
        .from('app_settings')
        .select('payment_model')
        .maybeSingle();
    if (error) throw error;
    return isPaymentModel(data?.payment_model) ? data.payment_model : undefined;
}

/** Whether this account may change app settings. */
export async function isAppAdmin(userId: string) {
    const { data, error } = await supabase
        .from('app_admins')
        .select('user_id')
        .eq('user_id', userId)
        .maybeSingle();
    if (error) throw error;
    return Boolean(data);
}

/** Changes the payment model for everyone (admins only). */
export async function savePaymentModel(model: PaymentModel) {
    const { data, error } = await supabase
        .from('app_settings')
        .update({
            payment_model: model,
            updated_at: new Date().toISOString(),
        })
        .eq('id', true)
        .select('payment_model');
    if (error) throw error;
    // Row-level security turns a refused update into no rows, not an error.
    if (!data?.length) throw new Error('Not allowed to change app settings.');
}
