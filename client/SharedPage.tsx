import { useEffect, useState } from 'react';
import Brand from './components/Brand';
import LoadingSpinner from './components/LoadingSpinner';
import { dateOfDay } from './journal/nutrition';
import { getShared, type Shared } from './services/shareService';
import SharedDay from './share/SharedDay';
import SharedRecipe from './share/SharedRecipe';
import './App.css';
import './SharedPage.css';

/**
 * A shared recipe or diary day (/s/<id>), for anyone with the link: no
 * account, nothing to edit, in the app's own look, with a way to try it.
 */
export default function SharedPage({ id }: { id: string }) {
    const [state, setState] = useState<
        | { status: 'loading' }
        | { status: 'ready'; shared: Shared }
        | { status: 'missing' }
        | { status: 'failed' }
    >({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let live = true;
        getShared(id).then(
            (shared) => {
                if (live)
                    setState(
                        shared
                            ? { status: 'ready', shared }
                            : { status: 'missing' },
                    );
            },
            () => {
                if (live) setState({ status: 'failed' });
            },
        );
        return () => {
            live = false;
        };
    }, [id, attempt]);

    // Shared recipes and days stay out of search results (vercel.json also
    // sends X-Robots-Tag for /s/).
    useEffect(() => {
        const robots = document.createElement('meta');
        robots.name = 'robots';
        robots.content = 'noindex, nofollow';
        document.head.append(robots);
        return () => robots.remove();
    }, []);

    useEffect(() => {
        if (state.status !== 'ready') return;
        const { shared } = state;
        document.title =
            shared.kind === 'recipe'
                ? `${shared.recipe.recipeName} · Meal Maker`
                : `${dayTitle(shared.day)} · Meal Maker`;
    }, [state]);

    return (
        <div className="app shared-app">
            <header className="page-header page-header-meal-maker">
                <div className="page-header-inner">
                    <a
                        href="/"
                        className="shared-brand-link"
                        aria-label="Meal Maker"
                    >
                        <Brand className="page-header-brand" />
                    </a>
                    <a href="/" className="shared-try">
                        Try Meal Maker
                    </a>
                </div>
            </header>
            <div className="page-transition">
                <main className="page-content shared-content">
                    {state.status === 'loading' && (
                        <div
                            className="shared-status"
                            role="status"
                            aria-label="Loading"
                        >
                            <LoadingSpinner />
                        </div>
                    )}
                    {state.status === 'missing' && (
                        <div className="shared-status">
                            <h1>This link isn’t available</h1>
                            <p>
                                It may have been removed by the person who
                                shared it.
                            </p>
                        </div>
                    )}
                    {state.status === 'failed' && (
                        <div className="shared-status" role="alert">
                            <h1>Couldn’t open this link</h1>
                            <p>Please check your connection and try again.</p>
                            <button
                                type="button"
                                className="shared-retry"
                                onClick={() => {
                                    setState({ status: 'loading' });
                                    setAttempt((count) => count + 1);
                                }}
                            >
                                Try again
                            </button>
                        </div>
                    )}
                    {state.status === 'ready' &&
                        (state.shared.kind === 'recipe' ? (
                            <SharedRecipe recipe={state.shared.recipe} />
                        ) : (
                            <SharedDay
                                day={state.shared.day}
                                entries={state.shared.entries}
                            />
                        ))}
                    {state.status === 'ready' && (
                        <footer className="shared-footer">
                            <p>
                                Shared from <strong>Meal Maker</strong>:
                                balanced meals from the food you have, with the
                                nutrition for every portion.
                            </p>
                            <a href="/" className="shared-footer-try">
                                Try it free
                            </a>
                        </footer>
                    )}
                </main>
            </div>
        </div>
    );
}

function dayTitle(day: string) {
    return dateOfDay(day).toLocaleDateString(undefined, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    });
}
