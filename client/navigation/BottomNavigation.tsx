import { mainTabs, type Page } from './pages';
import TabIcon from './TabIcon';
import './BottomNavigation.css';

export default function BottomNavigation({
    currentPage,
    onNavigate,
    tabs = mainTabs,
}: {
    currentPage: Page;
    onNavigate: (page: Page) => void;
    /** Fewer tabs, for someone not signed in. */
    tabs?: typeof mainTabs;
}) {
    return (
        <nav className="bottom-navigation" aria-label="Main tabs">
            {tabs.map(({ page, label }) => {
                const active = currentPage === page;
                return (
                    <button
                        key={page}
                        type="button"
                        className={`bottom-navigation-tab${active ? ' bottom-navigation-tab-active' : ''}`}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => onNavigate(page)}
                    >
                        <span className="bottom-navigation-icon">
                            <TabIcon page={page} active={active} />
                        </span>
                        <span className="bottom-navigation-label">{label}</span>
                    </button>
                );
            })}
        </nav>
    );
}
