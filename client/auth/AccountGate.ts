import { createContext, useContext } from 'react';
import type { PendingSave } from '../services/pendingSave';

/**
 * For a guest (a shared recipe or day opened without an account): asks
 * them to create an account before something is saved, holding `item` to
 * save once they have. Returns true when it did (the caller stops), false
 * for a signed-in person (the caller saves as usual). Absent in the app.
 */
export type AccountGate = (item?: PendingSave) => boolean;

export const AccountGateContext = createContext<AccountGate | null>(null);

export function useAccountGate() {
    return useContext(AccountGateContext);
}
