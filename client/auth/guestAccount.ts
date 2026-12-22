import { createContext, useContext } from 'react';

/**
 * Log in and Sign up for someone not signed in, for quiet "save your own"
 * lines deep in shared pieces (Create's My Foods shelf); null when signed in.
 */
export type GuestAccount = { signIn: () => void; signUp: () => void };

export const GuestAccountContext = createContext<GuestAccount | null>(null);

export const useGuestAccount = () => useContext(GuestAccountContext);
