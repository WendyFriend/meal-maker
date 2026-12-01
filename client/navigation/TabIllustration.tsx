import type { Page } from './pages';

/**
 * The top tabs' small illustrations (tablets and desktops), as Airbnb's
 * tabs show a picture of each thing rather than a line icon: flat shapes
 * with one lighter facet, in the logo's own style and colours. Phones keep
 * the bottom bar's line icons (`TabIcon`).
 */
export default function TabIllustration({ page }: { page: Page }) {
    if (page === 'meal-maker')
        // A pot on the stove, steaming.
        return (
            <svg viewBox="0 0 40 40" aria-hidden="true">
                <path
                    d="M15 3.5c-1.6 1.6 1.6 3.2 0 4.8M20 2.5c-1.6 1.6 1.6 3.2 0 4.8M25 3.5c-1.6 1.6 1.6 3.2 0 4.8"
                    fill="none"
                    stroke="#c3cfcb"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                />
                <rect
                    x="17.5"
                    y="9"
                    width="5"
                    height="3.5"
                    rx="1.75"
                    fill="#c9483c"
                />
                <path
                    d="M7.5 16c0-3.2 5.6-5 12.5-5s12.5 1.8 12.5 5Z"
                    fill="#e65a4c"
                />
                <path
                    d="M7.5 16c0-2.6 3.7-4.3 8.5-4.8-1.6 1.3-2.4 2.9-2.5 4.8Z"
                    fill="#f0786a"
                />
                <rect x="3" y="20" width="6" height="4" rx="2" fill="#d94c3f" />
                <rect
                    x="31"
                    y="20"
                    width="6"
                    height="4"
                    rx="2"
                    fill="#d94c3f"
                />
                <path
                    d="M7 17h26v11.5a7 7 0 0 1-7 7H14a7 7 0 0 1-7-7Z"
                    fill="#ff6552"
                />
                <path d="M7 17h8.5v18.5H14a7 7 0 0 1-7-7Z" fill="#ff8c6f" />
                <rect
                    x="6"
                    y="15.5"
                    width="28"
                    height="3.5"
                    rx="1.75"
                    fill="#d94c3f"
                />
            </svg>
        );
    if (page === 'my-journal')
        // A desk calendar with today ticked.
        return (
            <svg viewBox="0 0 40 40" aria-hidden="true">
                <rect
                    x="6"
                    y="9"
                    width="28"
                    height="28"
                    rx="5"
                    fill="#e9dfcd"
                />
                <rect x="6" y="7" width="28" height="28" rx="5" fill="#fff" />
                <path
                    d="M6 12a5 5 0 0 1 5-5h18a5 5 0 0 1 5 5v4H6Z"
                    fill="#628f64"
                />
                <path d="M6 12a5 5 0 0 1 5-5h4v9H6Z" fill="#79a67a" />
                <rect
                    x="12"
                    y="3.5"
                    width="3.4"
                    height="7"
                    rx="1.7"
                    fill="#3e6a47"
                />
                <rect
                    x="24.6"
                    y="3.5"
                    width="3.4"
                    height="7"
                    rx="1.7"
                    fill="#3e6a47"
                />
                <path
                    d="m13.5 25.5 4 4 9-9"
                    fill="none"
                    stroke="#ff6552"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </svg>
        );
    if (page === 'my-recipes')
        // An open cookbook with a ribbon.
        return (
            <svg viewBox="0 0 40 40" aria-hidden="true">
                <path
                    d="M2.5 12.5c6-1.2 12.5 0 17.5 3 5-3 11.5-4.2 17.5-3V35c-6-1.2-12.5 0-17.5 3-5-3-11.5-4.2-17.5-3Z"
                    fill="#e0904f"
                />
                <path
                    d="M5 9c5.6-1 11 .3 15 3.6V35c-4-3.2-9.4-4.6-15-3.6Z"
                    fill="#fff"
                />
                <path
                    d="M35 9c-5.6-1-11 .3-15 3.6V35c4-3.2 9.4-4.6 15-3.6Z"
                    fill="#f5ecdd"
                />
                <path
                    d="M8.5 15.5c2.8-.3 5.4.3 7.6 1.6M8.5 20.5c2.8-.3 5.4.3 7.6 1.6M8.5 25.5c2.8-.3 5.4.3 7.6 1.6"
                    fill="none"
                    stroke="#e2d6c3"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                />
                <path d="M25.5 10.4V21l2.5-2 2.5 2V9.6Z" fill="#ff6552" />
            </svg>
        );
    // My Foods: a carrot, as on the bottom bar.
    return (
        <svg viewBox="0 0 40 40" aria-hidden="true">
            <Carrot />
        </svg>
    );
}

/** The carrot, leaning, with its leaves. */
function Carrot() {
    return (
        <>
            <path
                d="M23.5 7.5c-1.4-3 0-5.9 2.8-6.5 1.5 2.6 1 5.6-1.2 7.4ZM26.8 10.8c2.6-2 5.9-1.9 7.8.1-2 2.4-5.3 2.8-7.6 1.1Z"
                fill="#628f64"
            />
            <path
                d="M26 7.4c.6-2.6 3-4.1 5.6-3.6-.1 2.7-2.4 4.6-5 4.4Z"
                fill="#79a67a"
            />
            <path
                d="M17.8 11.5a7.4 7.4 0 0 1 10.6 10.6c-5.4 5.4-13.6 10.9-19.8 12.6a2.2 2.2 0 0 1-2.9-2.9c1.7-6.2 7.2-14.4 12.1-20.3Z"
                fill="#f5913e"
            />
            <path
                d="M17.8 11.5c2-1.8 4.4-2.6 6.8-2.3-3.6 2.4-9.8 11-14.9 22.2l-1.7 3.3a2.2 2.2 0 0 1-2.4-2.9c1.7-6.2 7.3-14.4 12.2-20.3Z"
                fill="#f9ac64"
            />
            <path
                d="m13.6 17.6 2.4 2.4M10 23.4l2.1 2.1M20.6 25l-2.3-2.3"
                fill="none"
                stroke="#d66f22"
                strokeWidth="1.7"
                strokeLinecap="round"
            />
        </>
    );
}
