import type { Page } from './pages';

/** A main tab's icon (filled when it is the current tab), shared by the bottom and top tabs. */
export default function TabIcon({
    page,
    active,
}: {
    page: Page;
    active: boolean;
}) {
    if (page === 'meal-maker')
        // A pot with its lid on, steaming: the top tabs' pot (TabIllustration).
        return (
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9.5 1.8c-.8.8.8 1.6 0 2.4m5-2.4c-.8.8.8 1.6 0 2.4" />
                <path
                    className={
                        active ? 'bottom-navigation-icon-fill' : undefined
                    }
                    d="M4 10.5c0-2.2 3.6-3.6 8-3.6s8 1.4 8 3.6Z"
                />
                <path d="M12 5.2v1.7" />
                <path
                    className={
                        active ? 'bottom-navigation-icon-fill' : undefined
                    }
                    d="M5 13h14v5a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3Z"
                />
                <path d="M2.5 14.5H5m14 0h2.5" />
            </svg>
        );
    if (page === 'my-journal')
        return (
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect
                    className={
                        active ? 'bottom-navigation-icon-fill' : undefined
                    }
                    x="3"
                    y="5"
                    width="18"
                    height="16"
                    rx="2"
                />
                <path d="M7 3v4m10-4v4" />
                {active ? (
                    <path
                        className="bottom-navigation-icon-detail"
                        d="M3 10h18m-12 5 2.2 2.2L16 12.5"
                    />
                ) : (
                    <path d="M3 10h18" />
                )}
            </svg>
        );
    if (page === 'my-recipes')
        return (
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                    className={
                        active ? 'bottom-navigation-icon-fill' : undefined
                    }
                    d="M12 5c-2.5-1.8-5.7-2-9-1v16c3.3-1 6.5-.8 9 1 2.5-1.8 5.7-2 9-1V4c-3.3-1-6.5-.8-9 1Z"
                />
                <path
                    className={
                        active ? 'bottom-navigation-icon-detail' : undefined
                    }
                    d="M12 5v16"
                />
            </svg>
        );
    if (page === 'my-ingredients')
        // A chubby carrot: round top, soft tip, ridges and two leaves.
        return (
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                    className={
                        active ? 'bottom-navigation-icon-fill' : undefined
                    }
                    d="M10.7 7.1a4.4 4.4 0 0 1 6.2 6.2c-3.3 3.3-8.3 6.6-12 7.6a1.3 1.3 0 0 1-1.8-1.8c1-3.7 4.3-8.7 7.6-12Z"
                />
                <path
                    className={
                        active ? 'bottom-navigation-icon-detail' : undefined
                    }
                    d="m7.9 10.7 1.5 1.5m-3.7 2.1 1.3 1.3m5.6 0.1-1.4-1.4"
                />
                <path
                    className={
                        active ? 'bottom-navigation-icon-fill' : undefined
                    }
                    d="M16.2 6.6C14.9 4.9 15.2 2.6 17 1.8c1.3 1.5 1.3 3.7 0 5.1m.6 1c1.6-1.5 4-1.6 5.2-.3-1.2 1.6-3.5 2-5.2.9"
                />
            </svg>
        );
    // Profile: a person, head and shoulders.
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle
                className={active ? 'bottom-navigation-icon-fill' : undefined}
                cx="12"
                cy="8"
                r="4"
            />
            <path
                className={active ? 'bottom-navigation-icon-fill' : undefined}
                d="M4 20.5c.6-4 3.9-6.5 8-6.5s7.4 2.5 8 6.5Z"
            />
        </svg>
    );
}
