import { mainTabs, type Page } from './pages';
import TabIllustration from './TabIllustration';
import './TopNavigation.css';

// Profile is the round avatar at the header's end, as Airbnb's account
// button is, so four tabs sit in the middle.
const accountTabs = mainTabs.filter(({ page }) => page !== 'profile');

/**
 * The main tabs across the top of the header on larger screens, as Airbnb's
 * site has them: a small illustration beside each label, the current one
 * in ink with an underline (the bottom bar shows instead at phone width,
 * where this hides).
 */
export default function TopNavigation({
    currentPage,
    activePage,
    onNavigate,
    tabs = accountTabs,
}: {
    currentPage: Page;
    /** The tab a sub-page belongs to, shown as current there. */
    activePage?: Page;
    onNavigate: (page: Page) => void;
    /** Fewer tabs, for someone not signed in. */
    tabs?: typeof mainTabs;
}) {
    const shown = activePage ?? currentPage;
    return (
        <nav className="top-navigation" aria-label="Primary">
            {tabs.map(({ page, label }) => (
                <button
                    key={page}
                    type="button"
                    className={`top-navigation-tab${shown === page ? ' top-navigation-tab-active' : ''}`}
                    aria-current={currentPage === page ? 'page' : undefined}
                    onClick={() => onNavigate(page)}
                >
                    <span className="top-navigation-icon">
                        <TabIllustration page={page} />
                    </span>
                    {/* The bold copy keeps the width when the tab turns current. */}
                    <span className="top-navigation-label" data-label={label}>
                        {label}
                    </span>
                </button>
            ))}
        </nav>
    );
}

/** Profile, as the signed-in person's initial in a circle (a guest's person). */
export function TopNavigationProfile({
    email,
    current,
    active,
    onNavigate,
}: {
    email?: string;
    /** On Profile itself. */
    current: boolean;
    /** On Profile or one of its sub-pages. */
    active: boolean;
    onNavigate: (page: Page) => void;
}) {
    return (
        <button
            type="button"
            className={`top-navigation-profile${active ? ' top-navigation-profile-active' : ''}`}
            aria-label="Profile"
            title="Profile"
            aria-current={current ? 'page' : undefined}
            onClick={() => onNavigate('profile')}
        >
            {email ? (
                <span aria-hidden="true">{email.charAt(0).toUpperCase()}</span>
            ) : (
                // Someone not signed in: a person, as Airbnb's account button.
                <svg
                    className="top-navigation-guest"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                >
                    <circle cx="12" cy="9" r="3.6" />
                    <path d="M5.5 19.5c1.2-3.3 3.6-5 6.5-5s5.3 1.7 6.5 5" />
                </svg>
            )}
        </button>
    );
}
