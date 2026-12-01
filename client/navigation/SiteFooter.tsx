import { APP_VERSION } from '../version';
import type { Page } from './pages';
import './SiteFooter.css';

const columns: { title: string; links: { page: Page; label: string }[] }[] = [
    {
        title: 'Support',
        links: [
            { page: 'feedback', label: 'Send Feedback' },
            { page: 'support', label: 'Support Meal Maker' },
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
    return (
        <footer className="site-footer">
            <div className="site-footer-inner">
                <nav className="site-footer-columns" aria-label="Footer">
                    {columns.map(({ title, links }) => (
                        <section key={title}>
                            <h2>{title}</h2>
                            <ul>
                                {links.map(({ page, label }) => (
                                    <li key={page}>
                                        <button
                                            type="button"
                                            onClick={() => onNavigate(page)}
                                        >
                                            {label}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </nav>
                <p className="site-footer-legal">
                    © {new Date().getFullYear()} Meal Maker
                    <span aria-hidden="true"> · </span>
                    Version {APP_VERSION}
                </p>
            </div>
        </footer>
    );
}
