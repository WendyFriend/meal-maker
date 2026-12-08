import { useState } from 'react';
import { useAuth } from './auth/useAuth';
import ActionToast from './components/ActionToast';
import { setAccountTheme, useChosenTheme } from './settings';
import { THEMES, THEME_GROUPS, applyTheme, type ThemeId } from './themes';
import './ThemePage.css';

/**
 * Profile › Theme, its own page as iOS's Display & Brightness, Telegram's
 * Chat Themes and X's Display settings are: a live preview at the top
 * (the whole app already shows the theme), then the themes as grouped
 * rows (a mini preview and the name), the chosen one ticked. A pick shows at once and saves with the
 * account; a failed save puts the old theme back.
 */
export default function ThemePage() {
    const { user } = useAuth();
    const chosen = useChosenTheme();
    // Without an account (and while a save is on its way) the page's own.
    const [picked, setPicked] = useState<ThemeId>();
    const current = user ? chosen : (picked ?? chosen);
    const [failed, setFailed] = useState(0);

    function choose(id: ThemeId) {
        if (id === current) return;
        const before = current;
        applyTheme(id);
        setPicked(id);
        if (!user) return;
        setAccountTheme(user.id, id).catch(() => {
            applyTheme(before);
            setPicked(before);
            setFailed((count) => count + 1);
        });
    }

    return (
        <section
            className="theme-page saved-collection"
            aria-labelledby="theme-heading"
        >
            <h1 id="theme-heading" className="theme-page-title">
                Theme
            </h1>

            {/* Stays in view while the list scrolls, so every pick shows. */}
            <div className="theme-preview-dock">
                <ThemePreview />
            </div>

            {THEME_GROUPS.map((group) => (
                <section
                    key={group.id}
                    className="theme-group"
                    aria-labelledby={`theme-group-${group.id}`}
                >
                    <h2 id={`theme-group-${group.id}`}>{group.title}</h2>
                    <div
                        className="theme-list"
                        role="radiogroup"
                        aria-labelledby={`theme-group-${group.id}`}
                    >
                        {THEMES.filter((theme) => theme.group === group.id).map(
                            (theme) => (
                                <button
                                    key={theme.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={theme.id === current}
                                    aria-label={theme.name}
                                    className="theme-row"
                                    onClick={() => choose(theme.id)}
                                >
                                    <span
                                        className="theme-swatch"
                                        style={{ background: theme.bg }}
                                        aria-hidden="true"
                                    >
                                        <span
                                            className="theme-swatch-ink"
                                            style={{ background: theme.ink }}
                                        />
                                        <span className="theme-swatch-text" />
                                        <span
                                            className="theme-swatch-accent"
                                            style={{
                                                background: theme.accent,
                                            }}
                                        />
                                    </span>
                                    <span className="theme-row-name">
                                        {theme.name}
                                    </span>
                                    <svg
                                        className="theme-row-check"
                                        viewBox="0 0 24 24"
                                        aria-hidden="true"
                                    >
                                        <path d="m5 12.5 4.5 4.5L19 7.5" />
                                    </svg>
                                </button>
                            ),
                        )}
                    </div>
                </section>
            ))}

            {failed > 0 && (
                <ActionToast
                    key={failed}
                    placement="floating"
                    icon="!"
                    message="Could not save your theme. Please try again."
                    onClose={() => setFailed(0)}
                />
            )}
        </section>
    );
}

/** A small recipe card drawn in the current theme, as a live preview. */
function ThemePreview() {
    return (
        <div className="theme-preview" aria-hidden="true">
            <div className="theme-preview-head">
                <span className="theme-preview-name">Tomato basil pasta</span>
                <span className="theme-preview-add">＋</span>
            </div>
            <div className="theme-preview-card">
                <span className="theme-preview-kcal">
                    520 <small>kcal</small>
                </span>
                <span className="theme-preview-bar">
                    <span data-macro="carbs" />
                    <span data-macro="protein" />
                    <span data-macro="fat" />
                </span>
            </div>
            <div className="theme-preview-tabs">
                <span data-active>Ingredients</span>
                <span>Key Nutrients</span>
                <span>Steps</span>
            </div>
            <span className="theme-preview-button">Add to My Diary</span>
        </div>
    );
}
