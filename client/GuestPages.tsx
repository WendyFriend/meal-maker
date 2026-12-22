import type { Recipe } from '../shared/types/recipe';
import GuestNotice from './components/GuestNotice';
import RecipeCardPicture from './components/RecipeCardPicture';
import SavedCollectionRow from './components/SavedCollectionRow';
import { useMediaQuery } from './hooks/useMediaQuery';
import { LEGAL_PATHS } from './legal/legalPaths';
import { RecipeCardDetail } from './MyMeals';
import { ProfileLink } from './Profile';
import { LISTING_QUERY } from './utils/breakpoints';
import { SAMPLE_RECIPES } from './utils/sampleRecipes';
import './components/SavedCollection.css';
import './Profile.css';
import './GuestPages.css';

const noop = () => undefined;

/** Log in, with Sign up a tap away under it. */
function LogIn({
    onSignIn,
    onSignUp,
}: {
    onSignIn: () => void;
    onSignUp: () => void;
}) {
    return (
        <>
            <button
                type="button"
                className="guest-account-log-in"
                onClick={onSignIn}
            >
                Log in
            </button>
            <p className="guest-account-sign-up">
                Don’t have an account?{' '}
                <button type="button" onClick={onSignUp}>
                    Sign up
                </button>
            </p>
        </>
    );
}

/**
 * My Recipes for someone not signed in, as Foods shows everyday foods:
 * popular recipes to open, cook from or add to the diary, then, quietly
 * at the end (as Spotify's signed-out player keeps "log in" at the
 * bottom), the way to keep their own.
 */
export function GuestRecipes({
    onOpen,
    onSignIn,
    onSignUp,
}: {
    onOpen: (recipe: Recipe) => void;
    onSignIn: () => void;
    onSignUp: () => void;
}) {
    const wide = useMediaQuery(LISTING_QUERY);
    return (
        <section
            className={`my-meals guest-recipes saved-collection${wide ? ' collection-wide' : ''}`}
            aria-labelledby="guest-recipes-title"
        >
            <header className="saved-collection-intro">
                <div className="saved-collection-title">
                    <h1 id="guest-recipes-title">My Recipes</h1>
                </div>
            </header>
            <section
                className="food-lookup"
                aria-labelledby="popular-recipes-title"
            >
                <h2 id="popular-recipes-title" className="food-lookup-title">
                    Popular recipes
                </h2>
                <div
                    className={`saved-collection-list${wide ? ' collection-grid' : ''}`}
                >
                    {SAMPLE_RECIPES.map((recipe) => (
                        <SavedCollectionRow
                            key={recipe.id}
                            name={recipe.recipeName}
                            detail={<RecipeCardDetail recipe={recipe} />}
                            media={
                                wide ? (
                                    <RecipeCardPicture recipe={recipe} />
                                ) : (
                                    <span className="my-meals-row-picture">
                                        <RecipeCardPicture
                                            recipe={recipe}
                                            compact
                                        />
                                    </span>
                                )
                            }
                            selecting={false}
                            selected={false}
                            onPressStart={noop}
                            onPressMove={noop}
                            onPressEnd={noop}
                            onActivate={() => onOpen(recipe)}
                            onKeyActivate={noop}
                            onMenu={noop}
                        />
                    ))}
                </div>
            </section>
            <GuestNotice
                account={{ signIn: onSignIn, signUp: onSignUp }}
                what="recipes"
                className="guest-recipes-notice"
            />
        </section>
    );
}

/**
 * Profile for someone not signed in, laid out as the signed-in one: the
 * round avatar (a person) where their initial goes, Log in where their
 * email goes, then the same grouped rows, here the public pages.
 */
export function GuestProfile({
    onSignIn,
    onSignUp,
    onOpenFeedback,
    onOpenSupport,
}: {
    onSignIn: () => void;
    onSignUp: () => void;
    onOpenFeedback: () => void;
    /** Support Meal Maker, the tip jar (while on donations). */
    onOpenSupport?: () => void;
}) {
    return (
        <section
            className="profile saved-collection"
            aria-labelledby="guest-profile-heading"
        >
            <header className="saved-collection-intro">
                <div className="saved-collection-title">
                    <h1 id="guest-profile-heading">Profile</h1>
                </div>
            </header>

            <div className="profile-account guest-profile-account">
                <span className="profile-avatar" aria-hidden="true">
                    <svg viewBox="0 0 24 24" className="guest-profile-person">
                        <circle cx="12" cy="9" r="3.6" />
                        <path d="M5.5 19.5c1.2-3.3 3.6-5 6.5-5s5.3 1.7 6.5 5" />
                    </svg>
                </span>
                <p className="guest-profile-text">
                    Keep your diary, recipes and foods on all your devices.
                </p>
                <LogIn onSignIn={onSignIn} onSignUp={onSignUp} />
            </div>

            <section
                className="profile-settings profile-insights"
                aria-labelledby="guest-profile-help-title"
            >
                <h2 id="guest-profile-help-title">Meal Maker</h2>
                <div className="profile-link-group">
                    <ProfileLink
                        label="Send Feedback"
                        tone="green"
                        icon={
                            <path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5Z" />
                        }
                        onClick={onOpenFeedback}
                    />
                    {onOpenSupport && (
                        <ProfileLink
                            label="Support Meal Maker"
                            icon={
                                <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
                            }
                            onClick={onOpenSupport}
                        />
                    )}
                    <ProfileLink
                        label="Help & Support"
                        href={LEGAL_PATHS.support}
                        icon={
                            <>
                                <circle cx="12" cy="12" r="8.5" />
                                <path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 16.6v.1" />
                            </>
                        }
                    />
                    <ProfileLink
                        label="Privacy"
                        tone="blue"
                        href={LEGAL_PATHS.privacy}
                        icon={
                            <path d="M12 3.5 5 6.5v5c0 4.4 3 7.8 7 9 4-1.2 7-4.6 7-9v-5Z" />
                        }
                    />
                    <ProfileLink
                        label="Terms"
                        tone="gold"
                        href={LEGAL_PATHS.terms}
                        icon={
                            <>
                                <path d="M7 3.5h7.5L18 7v13.5H7Z" />
                                <path d="M10 11h5M10 14.5h5" />
                            </>
                        }
                    />
                </div>
            </section>
        </section>
    );
}

/**
 * A guest's diary: where it is kept, and the way to keep it everywhere,
 * as Duolingo asks to save a guest's progress.
 */
export function DeviceDiaryNotice({ onSignUp }: { onSignUp: () => void }) {
    return (
        <p className="device-diary-notice">
            Saved on this device.{' '}
            <button type="button" onClick={onSignUp}>
                Sign up
            </button>{' '}
            to keep it everywhere.
        </p>
    );
}
