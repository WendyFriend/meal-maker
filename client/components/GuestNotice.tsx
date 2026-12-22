import type { GuestAccount } from '../auth/guestAccount';
import './GuestNotice.css';

/**
 * A guest's quiet way to keep their own (recipes, foods), placed after the
 * content as Airbnb's "You won't be charged yet" and Spotify's signed-out
 * "log in" sit: small, muted and centred, never in the way.
 */
export default function GuestNotice({
    account,
    what,
    className = '',
}: {
    account: GuestAccount;
    /** "recipes", "foods". */
    what: string;
    className?: string;
}) {
    return (
        <p className={`device-diary-notice ${className}`.trim()}>
            <button type="button" onClick={account.signIn}>
                Log in
            </button>{' '}
            or{' '}
            <button type="button" onClick={account.signUp}>
                sign up
            </button>{' '}
            to save your own {what}.
        </p>
    );
}
