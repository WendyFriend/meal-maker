import { supabase } from '../lib/supabase';

/**
 * Headers for a JSON request to the app's own API, with the sign-in token
 * when someone is signed in: the server counts free meals and scans on the
 * account, and Plus requests need to know who is asking.
 */
export async function apiHeaders(): Promise<Record<string, string>> {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
}
