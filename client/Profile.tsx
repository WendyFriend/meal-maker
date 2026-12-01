import { useState, type ReactNode } from 'react';
import { useAuth } from './auth/useAuth';
import LoadingSpinner from './components/LoadingSpinner';
import ConfirmPopover from './components/ConfirmPopover';
import {
    mealPreferencesEnabled,
    setMealPreferencesEnabled,
    showDeveloperSettings,
} from './features';
import { deleteAccount } from './services/accountService';
import { setCalorieBars, useCalorieBars } from './settings';
import { APP_VERSION } from './version';
import './components/CollectionSelection.css';
import './Profile.css';

/**
 * Profile: who is signed in, then Log Out and a quiet Delete Account link
 * (confirmed first) at the bottom of the page. iOS Settings style.
 */
export default function Profile({
    onSignOut,
    onAccountDeleted,
    onOpenWeeklyReport,
    onOpenFeedback,
    onOpenSupport,
}: {
    onSignOut: () => void;
    onAccountDeleted: () => void;
    onOpenWeeklyReport?: () => void;
    onOpenFeedback?: () => void;
    onOpenSupport?: () => void;
}) {
    const { user } = useAuth();
    const [error, setError] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [showMealPreferences, setShowMealPreferences] = useState(
        mealPreferencesEnabled,
    );
    const showCalorieBars = useCalorieBars();
    const email = user?.email ?? '';

    async function removeAccount() {
        setDeleting(true);
        setError('');
        try {
            await deleteAccount();
            onAccountDeleted();
        } catch {
            setDeleting(false);
            setError('Could not delete your account. Please try again.');
        }
    }

    return (
        <section
            className="profile saved-collection"
            aria-labelledby="profile-heading"
        >
            <header className="saved-collection-intro">
                <div className="saved-collection-title">
                    <h1 id="profile-heading">Profile</h1>
                </div>
            </header>

            <div className="profile-account">
                <span className="profile-avatar" aria-hidden="true">
                    {email.charAt(0).toUpperCase() || '?'}
                </span>
                <p className="profile-email">{email}</p>
            </div>

            {onOpenWeeklyReport && (
                <section
                    className="profile-settings profile-insights"
                    aria-labelledby="profile-insights-title"
                >
                    <h2 id="profile-insights-title">Insights</h2>
                    <ProfileLink
                        label="Weekly Report"
                        tone="blue"
                        icon={<path d="M5 19V11M10 19V6M15 19v-9M20 19V4" />}
                        onClick={onOpenWeeklyReport}
                    />
                </section>
            )}

            {onOpenFeedback && onOpenSupport && (
                <section
                    className="profile-settings profile-insights"
                    aria-labelledby="profile-support-title"
                >
                    <h2 id="profile-support-title">Meal Maker</h2>
                    <div className="profile-link-group">
                        <ProfileLink
                            label="Send Feedback"
                            tone="green"
                            icon={
                                <path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5Z" />
                            }
                            onClick={onOpenFeedback}
                        />
                        <ProfileLink
                            label="Support Meal Maker"
                            icon={
                                <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
                            }
                            onClick={onOpenSupport}
                        />
                    </div>
                </section>
            )}

            <section
                className="profile-settings"
                aria-labelledby="profile-ingredients-title"
            >
                <h2 id="profile-ingredients-title">Ingredients</h2>
                <label className="profile-switch-row">
                    <span
                        className="profile-link-icon profile-icon-gold"
                        aria-hidden="true"
                    >
                        <svg viewBox="0 0 24 24">
                            <path d="M4 8h16M4 16h9" />
                        </svg>
                    </span>
                    <span className="profile-link-label">Calorie bars</span>
                    <input
                        type="checkbox"
                        role="switch"
                        className="profile-switch"
                        aria-describedby="profile-calorie-bars-note"
                        checked={showCalorieBars}
                        disabled={!user}
                        onChange={(event) => {
                            if (!user) return;
                            setError('');
                            setCalorieBars(user.id, event.target.checked).catch(
                                () =>
                                    setError(
                                        'Could not save that setting. Please try again.',
                                    ),
                            );
                        }}
                    />
                </label>
                <p id="profile-calorie-bars-note" className="profile-note">
                    A thin bar under each ingredient showing its share of the
                    calories, on recipes and in My Diary.
                </p>
            </section>

            {showDeveloperSettings && (
                <section
                    className="profile-developer"
                    aria-labelledby="profile-developer-title"
                >
                    <h2 id="profile-developer-title">Development only</h2>
                    <label className="profile-switch-row">
                        <span>Show meal preferences</span>
                        <input
                            type="checkbox"
                            role="switch"
                            className="profile-switch"
                            checked={showMealPreferences}
                            onChange={(event) => {
                                setMealPreferencesEnabled(event.target.checked);
                                setShowMealPreferences(event.target.checked);
                            }}
                        />
                    </label>
                </section>
            )}

            {error && (
                <p className="profile-error" role="alert">
                    {error}
                </p>
            )}

            {/* Log Out and, quieter below it, Delete Account sit at the
                bottom of the page, as in most apps' settings. */}
            <div className="profile-actions">
                <button
                    type="button"
                    className="profile-log-out"
                    onClick={onSignOut}
                >
                    Log Out
                </button>
                <ConfirmPopover
                    trigger={
                        deleting ? (
                            <LoadingSpinner size="small" tone="inherit" />
                        ) : (
                            'Delete Account'
                        )
                    }
                    triggerClassName="profile-delete-link"
                    triggerDisabled={deleting}
                    label="Delete your account?"
                    panelClassName="profile-delete-confirm"
                    width={280}
                    message="Your recipes, ingredients and diary will be permanently deleted."
                    action="Delete Account"
                    onConfirm={() => void removeAccount()}
                />
                <p className="profile-version">Version {APP_VERSION}</p>
            </div>
        </section>
    );
}

/**
 * A row that opens a page, like an iOS Settings link, its icon on a tile in
 * its own colour so the rows are told apart at a glance (coral by default).
 */
function ProfileLink({
    label,
    icon,
    tone,
    onClick,
}: {
    label: string;
    icon: ReactNode;
    tone?: 'blue' | 'green' | 'gold';
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            className="profile-switch-row profile-link-row"
            onClick={onClick}
        >
            <span
                className={`profile-link-icon${tone ? ` profile-icon-${tone}` : ''}`}
                aria-hidden="true"
            >
                <svg viewBox="0 0 24 24">{icon}</svg>
            </span>
            <span className="profile-link-label">{label}</span>
            <svg
                className="profile-link-chevron"
                viewBox="0 0 24 24"
                aria-hidden="true"
            >
                <path d="m9 6 6 6-6 6" />
            </svg>
        </button>
    );
}
