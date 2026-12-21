import { useState, type ReactNode } from 'react';
import { useAuth } from './auth/useAuth';
import { useMediaQuery } from './hooks/useMediaQuery';
import { LISTING_QUERY } from './utils/breakpoints';
import LoadingSpinner from './components/LoadingSpinner';
import ConfirmPopover from './components/ConfirmPopover';
import {
    mealPreferencesEnabled,
    setMealPreferencesEnabled,
    showDeveloperSettings,
} from './features';
import { deleteAccount } from './services/accountService';
import {
    setCalorieBars,
    useCalorieBars,
    useChosenTheme,
    useHiddenNutrients,
    useTargetOverrides,
    useTargetProfile,
} from './settings';
import { targetProfileName } from './utils/dailyTargets';
import DailyTargetsSheet from './DailyTargetsSheet';
import ShownNutrientsSheet from './ShownNutrientsSheet';
import { shownNutrientsLabel } from './utils/shownNutrients';
import { themeOf } from './themes';
import { APP_VERSION } from './version';
import {
    membershipLabel,
    membershipState,
    setPaymentModel,
    useAppAdmin,
    usePaymentModel,
    usePlus,
} from './plus/plus';
import { savePaymentModel } from './services/appSettingsService';
import { PlusIconPaths } from './plus/PlusFeatures';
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
    onOpenPlus,
    onOpenSupport,
    onOpenTheme,
    onOpenDailyTargets,
}: {
    onSignOut: () => void;
    onAccountDeleted: () => void;
    onOpenWeeklyReport?: () => void;
    onOpenFeedback?: () => void;
    onOpenPlus?: () => void;
    /** Support Meal Maker, the tip jar (while on donations). */
    onOpenSupport?: () => void;
    onOpenTheme?: () => void;
    /** Computers open Daily targets as its own page, as Airbnb's settings. */
    onOpenDailyTargets?: () => void;
}) {
    const { user } = useAuth();
    const { membership, known: membershipKnown } = usePlus();
    const state = membershipState(membership);
    const paymentModel = usePaymentModel();
    const plusOn = paymentModel === 'plus';
    const appAdmin = useAppAdmin();
    const [error, setError] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [showMealPreferences, setShowMealPreferences] = useState(
        mealPreferencesEnabled,
    );
    const showCalorieBars = useCalorieBars();
    const theme = useChosenTheme();
    const targetProfile = useTargetProfile();
    const targetOverrides = useTargetOverrides();
    const [targetsOpen, setTargetsOpen] = useState(false);
    const hiddenNutrients = useHiddenNutrients();
    const [nutrientsOpen, setNutrientsOpen] = useState(false);
    const targetsPage = useMediaQuery(LISTING_QUERY) && onOpenDailyTargets;
    const email = user?.email ?? '';

    /** Saves a setting with the account, saying so if that fails. */
    function saveSetting(save: (userId: string) => Promise<unknown>) {
        if (!user) return;
        setError('');
        save(user.id).catch(() =>
            setError('Could not save that setting. Please try again.'),
        );
    }

    /** The owner's switch: changes how Meal Maker is paid for, for everyone. */
    function switchPaymentModel(plus: boolean) {
        const previous = paymentModel;
        setError('');
        setPaymentModel(plus ? 'plus' : 'donations');
        savePaymentModel(plus ? 'plus' : 'donations').catch(() => {
            setPaymentModel(previous);
            setError('Could not change how Meal Maker is paid for.');
        });
    }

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

            {onOpenPlus && plusOn && (
                <section
                    className="profile-settings profile-insights"
                    aria-labelledby="profile-plus-title"
                >
                    <h2 id="profile-plus-title">Membership</h2>
                    {!membershipKnown ? (
                        // Blank, keeping its place, until it loads on a new
                        // device, rather than offering Plus to a member.
                        <div className="profile-plus-pending" />
                    ) : state === 'none' || state === 'ended' ? (
                        // Not a member: a card in Plus's colours, as
                        // YouTube's and Spotify's account pages offer
                        // Premium, so the plans are a tap away on phones.
                        <button
                            type="button"
                            className="profile-plus-card"
                            onClick={onOpenPlus}
                        >
                            <span
                                className="profile-plus-card-icon"
                                aria-hidden="true"
                            >
                                <svg viewBox="0 0 24 24">
                                    <PlusIconPaths />
                                </svg>
                            </span>
                            <span className="profile-plus-card-text">
                                <strong>Meal Maker Plus</strong>
                                Unlimited meals, scans, photos and Weekly Report
                            </span>
                            <span className="profile-plus-card-action">
                                {state === 'none' ? 'Try free' : 'Rejoin'}
                            </span>
                        </button>
                    ) : (
                        <ProfileLink
                            label="Meal Maker Plus"
                            detail={membershipLabel(membership)}
                            alert={state === 'past-due'}
                            icon={<PlusIconPaths />}
                            onClick={onOpenPlus}
                        />
                    )}
                </section>
            )}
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

            {onOpenFeedback && (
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
                        {!plusOn && onOpenSupport && (
                            <ProfileLink
                                label="Support Meal Maker"
                                icon={
                                    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
                                }
                                onClick={onOpenSupport}
                            />
                        )}
                    </div>
                </section>
            )}

            {onOpenTheme && (
                <section
                    className="profile-settings profile-insights"
                    aria-labelledby="profile-appearance-title"
                >
                    <h2 id="profile-appearance-title">Appearance</h2>
                    <ProfileLink
                        label="Theme"
                        detail={themeOf(theme)?.name}
                        icon={
                            <>
                                <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.6 1.7-1.6h2a4 4 0 0 0 4-4c0-4-3.8-7.3-8.5-7.3Z" />
                                <circle
                                    cx="7.5"
                                    cy="11"
                                    r="1.2"
                                    fill="currentColor"
                                />
                                <circle
                                    cx="10.5"
                                    cy="7.2"
                                    r="1.2"
                                    fill="currentColor"
                                />
                                <circle
                                    cx="15"
                                    cy="7.6"
                                    r="1.2"
                                    fill="currentColor"
                                />
                            </>
                        }
                        onClick={onOpenTheme}
                    />
                </section>
            )}

            <section
                className="profile-settings profile-insights"
                aria-labelledby="profile-nutrition-title"
            >
                <h2 id="profile-nutrition-title">Nutrition</h2>
                <div className="profile-link-group">
                    <ProfileLink
                        label="Daily targets"
                        detail={targetProfileName(
                            targetProfile,
                            targetOverrides,
                        )}
                        tone="green"
                        icon={
                            <>
                                <circle cx="12" cy="12" r="8" />
                                <circle cx="12" cy="12" r="3.5" />
                            </>
                        }
                        onClick={targetsPage || (() => setTargetsOpen(true))}
                    />
                    <ProfileLink
                        label="Nutrients shown"
                        detail={shownNutrientsLabel(hiddenNutrients)}
                        tone="blue"
                        icon={
                            <path d="M9 6.5h11M9 12h11M9 17.5h11M4 6.5l1 1 1.8-2M4 12l1 1 1.8-2M4 17.5l1 1 1.8-2" />
                        }
                        onClick={() => setNutrientsOpen(true)}
                    />
                </div>
            </section>
            {targetsOpen && (
                <DailyTargetsSheet onClose={() => setTargetsOpen(false)} />
            )}
            {nutrientsOpen && (
                <ShownNutrientsSheet onClose={() => setNutrientsOpen(false)} />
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
                            const show = event.target.checked;
                            saveSetting((id) => setCalorieBars(id, show));
                        }}
                    />
                </label>
                <p id="profile-calorie-bars-note" className="profile-note">
                    Shows each ingredient’s share of a meal’s calories.
                </p>
            </section>

            {appAdmin && (
                <section
                    className="profile-settings"
                    aria-labelledby="profile-owner-title"
                >
                    <h2 id="profile-owner-title">Owner</h2>
                    <label className="profile-switch-row">
                        <span className="profile-link-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24">
                                <PlusIconPaths />
                            </svg>
                        </span>
                        <span className="profile-link-label">
                            Meal Maker Plus
                        </span>
                        <input
                            type="checkbox"
                            role="switch"
                            className="profile-switch"
                            aria-describedby="profile-payment-model-note"
                            checked={plusOn}
                            onChange={(event) =>
                                switchPaymentModel(event.target.checked)
                            }
                        />
                    </label>
                    <p id="profile-payment-model-note" className="profile-note">
                        {plusOn
                            ? 'On: weekly limits, and Plus to lift them.'
                            : 'Off: everything is free, with tips.'}{' '}
                        Applies to everyone.
                    </p>
                </section>
            )}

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
export function ProfileLink({
    label,
    detail,
    alert = false,
    icon,
    tone,
    onClick,
    href,
}: {
    label: string;
    /** A short muted note before the chevron. */
    detail?: string;
    /** Shows the note in coral (something needs their attention). */
    alert?: boolean;
    icon: ReactNode;
    tone?: 'blue' | 'green' | 'gold';
    onClick?: () => void;
    /** A public page, opened in a new tab, instead of `onClick`. */
    href?: string;
}) {
    const Row = href ? 'a' : 'button';
    return (
        <Row
            {...(href
                ? { href, target: '_blank', rel: 'noopener' }
                : { type: 'button' as const, onClick })}
            className="profile-switch-row profile-link-row"
        >
            <span
                className={`profile-link-icon${tone ? ` profile-icon-${tone}` : ''}`}
                aria-hidden="true"
            >
                <svg viewBox="0 0 24 24">{icon}</svg>
            </span>
            <span className="profile-link-label">{label}</span>
            {detail && (
                <span
                    className="profile-link-detail"
                    data-alert={alert || undefined}
                >
                    {detail}
                </span>
            )}
            <svg
                className="profile-link-chevron"
                viewBox="0 0 24 24"
                aria-hidden="true"
            >
                <path d="m9 6 6 6-6 6" />
            </svg>
        </Row>
    );
}
