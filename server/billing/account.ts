import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * The server's own access to accounts: Supabase with the service role key
 * (SUPABASE_SERVICE_ROLE_KEY; the URL is SUPABASE_URL or the app's
 * VITE_SUPABASE_URL), and who a request's sign-in token belongs to.
 */

export function env(name: string, fallback?: string) {
    const value =
        process.env[name] || (fallback ? process.env[fallback] : undefined);
    if (!value) throw new Error(`${name} is not set.`);
    return value;
}

let adminClient: SupabaseClient | undefined;
export function admin() {
    adminClient ??= createClient(
        env('SUPABASE_URL', 'VITE_SUPABASE_URL'),
        env('SUPABASE_SERVICE_ROLE_KEY'),
        { auth: { persistSession: false, autoRefreshToken: false } },
    );
    return adminClient;
}

/** The signed-in person a request's `Authorization: Bearer` token is for. */
export async function userOf(authorization: string | string[] | undefined) {
    const token =
        typeof authorization === 'string'
            ? authorization.replace(/^Bearer\s+/i, '')
            : '';
    if (!token) return undefined;
    const { data, error } = await admin().auth.getUser(token);
    return error || !data.user ? undefined : data.user;
}
