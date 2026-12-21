import { LEGAL_PATHS } from '../legal/legalPaths';
import { usePaymentModel } from '../plus/plus';
import { APP_VERSION } from '../version';
import type { Page } from './pages';
import './SiteFooter.css';

type FooterLink =
    | { page: Page; label: string }
    // The public pages have addresses of their own, and open in a new tab
    // so the app stays where it was.
    | { href: string; label: string };

/** The columns, with Plus's links or, on donations, the tip jar's. */
const columnsFor = (
    plusOn: boolean,
): { title: string; links: FooterLink[] }[] => [
    {
        title: 'Support',
        links: [
            { page: 'feedback', label: 'Send Feedback' },
            { href: LEGAL_PATHS.support, label: 'Help & Support' },
            plusOn
                ? { href: LEGAL_PATHS.pricing, label: 'Pricing' }
                : { page: 'donate', label: 'Support Meal Maker' },
        ],
    },
    {
        title: 'Explore',
        links: [
            { page: 'meal-maker', label: 'Create a meal' },
            { page: 'my-journal', label: 'My Diary' },
            { page: 'my-recipes', label: 'My Recipes' },
            { page: 'my-ingredients', label: 'My Foods' },
        ],
    },
    {
        title: 'Account',
        links: [
            { page: 'profile', label: 'Profile' },
            ...(plusOn
                ? [{ page: 'plus', label: 'Meal Maker Plus' } as const]
                : []),
            { page: 'weekly-report', label: 'Weekly Report' },
        ],
    },
];

/**
 * Larger screens end every page with a website's footer, as Airbnb's:
 * columns of quiet links on a soft band (Support first), then a line with
 * the copyright and version. Phones have their tabs and Profile instead.
 */
export default function SiteFooter({
    onNavigate,
}: {
    onNavigate: (page: Page) => void;
}) {
    const columns = columnsFor(usePaymentModel() === 'plus');
    return (
        <footer className="site-footer">
            <div className="site-footer-inner">
                <nav className="site-footer-columns" aria-label="Footer">
                    {columns.map(({ title, links }) => (
                        <section key={title}>
                            <h2>{title}</h2>
                            <ul>
                                {links.map((link) => (
                                    <li key={link.label}>
                                        {'href' in link ? (
                                            <a
                                                href={link.href}
                                                target="_blank"
                                                rel="noopener"
                                            >
                                                {link.label}
                                            </a>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onNavigate(link.page)
                                                }
                                            >
                                                {link.label}
                                            </button>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </nav>
                <p className="site-footer-legal">
                    © {new Date().getFullYear()} Meal Maker
                    <span aria-hidden="true"> · </span>
                    <a
                        href={LEGAL_PATHS.privacy}
                        target="_blank"
                        rel="noopener"
                    >
                        Privacy
                    </a>
                    <span aria-hidden="true"> · </span>
                    <a href={LEGAL_PATHS.terms} target="_blank" rel="noopener">
                        Terms
                    </a>
                    <span aria-hidden="true"> · </span>
                    Version {APP_VERSION}
                </p>
            </div>
        </footer>
    );
}
