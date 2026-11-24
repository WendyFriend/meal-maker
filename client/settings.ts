import { useContext, useSyncExternalStore } from 'react';
import { AuthContext } from './auth/context';
import { supabase } from './lib/supabase';

/**
 * Display preferences saved with the account (Supabase user metadata), so
 * they follow the person to every device. A change shows at once on every
 * mounted page while it saves; a failure puts the old value back.
 */
const CALORIE_BARS = 'recipe_calorie_bars';
const listeners = new Set<() => void>();
/** A change not yet in the session's user, for whom it was made. */
let pending: { userId: string; show: boolean } | undefined;

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

function notify() {
    for (const listener of listeners) listener();
}

/** Whether Recipe Detail and My Diary show each ingredient's calorie bar (on by default). */
export function useCalorieBars() {
    const user = useContext(AuthContext)?.user;
    const change = useSyncExternalStore(subscribe, () => pending);
    if (user && change?.userId === user.id) return change.show;
    return user?.user_metadata?.[CALORIE_BARS] !== false;
}

export async function setCalorieBars(userId: string, show: boolean) {
    const before = pending;
    pending = { userId, show };
    notify();
    try {
        const { error } = await supabase.auth.updateUser({
            data: { [CALORIE_BARS]: show },
        });
        if (error) throw error;
    } catch (error) {
        if (pending?.userId === userId && pending.show === show) {
            pending = before;
            notify();
        }
        throw error;
    }
}
