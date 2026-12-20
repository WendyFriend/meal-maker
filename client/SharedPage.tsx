import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Recipe } from '../shared/types/recipe';
import type { UserIngredient } from '../shared/types/types';
import { AccountGateContext, type AccountGate } from './auth/AccountGate';
import AccountRequiredDialog from './auth/AccountRequiredDialog';
import type { AccountRequiredAction } from './auth/useGuestAccess';
import { useAuth } from './auth/useAuth';
import ActionToast from './components/ActionToast';
import { successToastColors } from './components/actionToastColors';
import Brand from './components/Brand';
import LoadingSpinner from './components/LoadingSpinner';
import { IngredientCollectionContext } from './ingredients/IngredientCollectionContext';
import { pageJournal } from './journal/journalStore';
import { dateOfDay } from './journal/nutrition';
import MyJournal from './MyJournal';
import RecipeDetail from './RecipeDetail';
import {
    getUserIngredients,
    saveUserIngredient,
} from './services/ingredientService';
import {
    holdPendingSave,
    savePending,
    takePendingSave,
    type PendingSave,
} from './services/pendingSave';
import {
    getShared,
    MEAL_SHARE_PATH,
    type Shared,
} from './services/shareService';
import { dismissKeyboard } from './utils/revealAboveKeyboard';
import './App.css';
import './SharedPage.css';

const PROMPT_FOR: Record<PendingSave['kind'], AccountRequiredAction> = {
    recipe: 'save-meal',
    meals: 'my-day',
    ingredient: 'save-ingredient',
};

/**
 * A shared recipe or diary day (/s/<id>), for anyone with the link. It is
 * Recipe Detail or My Diary itself, working on a copy kept on the page:
 * anyone can change it, and keeping it (Save, a food's ☆, Add to My Diary)
 * asks a guest to create an account first, then saves it to that account.
 */
export default function SharedPage({ id }: { id: string }) {
    const { user } = useAuth();
    const [state, setState] = useState<
        | { status: 'loading' }
        | { status: 'ready'; shared: Shared }
        | { status: 'missing' }
        | { status: 'failed' }
    >({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);
    const [prompt, setPrompt] = useState<AccountRequiredAction>();
    const [toast, setToast] = useState<{
        key: number;
        message: string;
        path?: string;
    }>();
    const [saving, setSaving] = useState(false);
    // What a guest asked to keep, also held on the device (see pendingSave)
    // in case signing up sends them through their email first.
    const held = useRef<PendingSave | undefined>(undefined);
    // The page's working copy: the recipe as last saved here, or the day's
    // meals.
    const recipe = useRef<Recipe | undefined>(undefined);
    const [journal, setJournal] = useState<ReturnType<typeof pageJournal>>();
    const [myIngredients, setMyIngredients] = useState<UserIngredient[]>([]);

    useEffect(() => {
        let live = true;
        getShared(id).then(
            (shared) => {
                if (!live) return;
                // A Create meal opens on Create itself.
                if (shared?.kind === 'meal') {
                    window.location.replace(`${MEAL_SHARE_PATH}${id}`);
                    return;
                }
                if (shared?.kind === 'recipe') recipe.current = shared.recipe;
                if (shared?.kind === 'day')
                    setJournal(pageJournal(shared.entries));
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
        if (shared.kind === 'meal') return;
        document.title =
            shared.kind === 'recipe'
                ? `${shared.recipe.recipeName} · Meal Maker`
                : `${dayTitle(shared.day)} · Meal Maker`;
    }, [state]);

    function say(message: string, path?: string) {
        setToast((current) => ({
            key: (current?.key ?? 0) + 1,
            message,
            path,
        }));
    }

    async function save(item: PendingSave) {
        setSaving(true);
        try {
            const { message, path } = await savePending(item);
            say(message, path);
        } catch {
            say('Could not save. Please try again.');
        } finally {
            setSaving(false);
        }
    }

    // Signed in (in the prompt, or already): what a guest asked to keep is
    // saved now.
    const savePendingNow = useEffectEvent(() => {
        const item = takePendingSave() ?? held.current;
        held.current = undefined;
        if (item) void save(item);
    });
    useEffect(() => {
        if (!user) return;
        savePendingNow();
        getUserIngredients().then(setMyIngredients, () => {});
    }, [user]);

    const gate: AccountGate | null = user
        ? null
        : (item) => {
              if (item) {
                  held.current = item;
                  holdPendingSave(item);
              }
              setPrompt(item ? PROMPT_FOR[item.kind] : 'sign-up');
              return true;
          };

    /** What Save keeps: the recipe as changed here, or the day's meals. */
    async function current(): Promise<PendingSave | undefined> {
        // A change still being typed saves on leave first (Save is outside
        // it), a moment after this tap.
        dismissKeyboard();
        await new Promise((resolve) => setTimeout(resolve, 60));
        if (journal)
            return {
                kind: 'meals',
                meals: journal
                    .entries()
                    .map(
                        ({
                            eatenAt,
                            mealName,
                            ingredients,
                            note,
                            photoUrls,
                        }) => ({
                            eatenAt,
                            mealName,
                            ingredients,
                            note,
                            photoUrls,
                        }),
                    ),
            };
        if (!recipe.current) return undefined;
        const {
            recipeName,
            ingredients,
            instructions,
            servings,
            photoUrl,
            photoUrls,
            photoCaptions,
            notes,
            stepPhotos,
            seasonings,
        } = recipe.current;
        return {
            kind: 'recipe',
            recipe: {
                recipeName,
                ingredients,
                instructions,
                servings,
                photoUrl,
                photoUrls,
                photoCaptions,
                notes,
                stepPhotos,
                seasonings,
            },
        };
    }

    async function saveAll() {
        const item = await current();
        if (!item) return;
        if (gate?.(item)) return;
        await save(item);
    }

    const ready = state.status === 'ready' ? state.shared : undefined;
    const emptyDay =
        ready?.kind === 'day' && journal && journal.entries().length === 0;

    return (
        <AccountGateContext value={gate}>
            <IngredientCollectionContext
                value={
                    user
                        ? {
                              ingredients: myIngredients,
                              save: async (ingredient) => {
                                  const created =
                                      await saveUserIngredient(ingredient);
                                  setMyIngredients((list) => [
                                      ...list,
                                      created,
                                  ]);
                              },
                              open: () => window.location.assign('/my-foods'),
                          }
                        : null
                }
            >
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
                            {ready ? (
                                <button
                                    type="button"
                                    className="shared-try shared-save"
                                    aria-label={
                                        ready.kind === 'recipe'
                                            ? 'Save to My Recipes'
                                            : 'Save to My Diary'
                                    }
                                    disabled={saving || emptyDay}
                                    onClick={() => void saveAll()}
                                >
                                    Save
                                </button>
                            ) : (
                                <a href="/" className="shared-try">
                                    Try Meal Maker
                                </a>
                            )}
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
                                        It may have been removed by the person
                                        who shared it.
                                    </p>
                                </div>
                            )}
                            {state.status === 'failed' && (
                                <div className="shared-status" role="alert">
                                    <h1>Couldn’t open this link</h1>
                                    <p>
                                        Please check your connection and try
                                        again.
                                    </p>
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
                            {ready?.kind === 'recipe' && (
                                <RecipeDetail
                                    recipe={ready.recipe}
                                    savedIngredients={myIngredients}
                                    // Changes stay on this page until Save.
                                    onSave={async (changed) => {
                                        recipe.current = changed;
                                        return changed;
                                    }}
                                />
                            )}
                            {ready?.kind === 'day' && journal && (
                                <MyJournal
                                    store={journal}
                                    initialDay={ready.day}
                                    initialOpen={ready.entries.map(
                                        (entry) => entry.id,
                                    )}
                                    savedIngredients={myIngredients}
                                    shareable={false}
                                />
                            )}
                            {ready && (
                                <footer className="shared-footer">
                                    <p>
                                        Shared from <strong>Meal Maker</strong>.
                                        Journal your meals, your recipes, your
                                        foods, your nutrition.
                                    </p>
                                    <a href="/" className="shared-footer-try">
                                        Try it free
                                    </a>
                                </footer>
                            )}
                        </main>
                    </div>
                    {prompt && !user && (
                        <AccountRequiredDialog
                            action={prompt}
                            onClose={() => setPrompt(undefined)}
                        />
                    )}
                    {toast && (
                        <ActionToast
                            key={toast.key}
                            message={toast.message}
                            placement="floating"
                            colors={successToastColors}
                            durationMs={toast.path ? 5000 : undefined}
                            action={
                                toast.path
                                    ? {
                                          label: 'View',
                                          onClick: () =>
                                              window.location.assign(
                                                  toast.path!,
                                              ),
                                      }
                                    : undefined
                            }
                            onClose={() => setToast(undefined)}
                        />
                    )}
                </div>
            </IngredientCollectionContext>
        </AccountGateContext>
    );
}

function dayTitle(day: string) {
    return dateOfDay(day).toLocaleDateString(undefined, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    });
}
