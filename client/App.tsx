import PageHeader, { type HeaderEditActions } from './navigation/PageHeader';
import {
    canUse,
    plusLimitReached,
    recordUse,
    usePaymentModel,
} from './plus/plus';
import { apiHeaders } from './services/apiHeaders';
import PlusHost from './plus/PlusHost';
import MealMakerPlus from './plus/MealMakerPlus';
import SupportMealMaker from './SupportMealMaker';
import {
    getShared,
    mealShareIdFromPath,
    type SharedMeal,
} from './services/shareService';
import ShareButton from './components/ShareButton';
import ActionToast from './components/ActionToast';
import { successToastColors } from './components/actionToastColors';
import { savePending, takePendingSave } from './services/pendingSave';
import WeeklyReport from './WeeklyReport';
import { DailyTargetsPage } from './DailyTargetsSheet';
import ThemePage from './ThemePage';
import SendFeedback from './SendFeedback';
import BottomNavigation from './navigation/BottomNavigation';
import TopNavigation, {
    TopNavigationProfile,
} from './navigation/TopNavigation';
import FoodDatabase from './FoodDatabase';
import {
    mainPageFromPath,
    mainPagePaths,
    foodPath,
    pageConfig,
    recipePath,
    routeFromPath,
    subPageParent,
    subPagePath,
    type MainPage,
    type Page,
    guestTabs,
} from './navigation/pages';
import {
    useCallback,
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import './App.css';
import type { AppError } from './meal-generator/types';
import {
    type GenerateMealRequest,
    type GenerateMealResponse,
    type IngredientInfo,
    type MealPreference,
    type PhotoSet,
    type UserIngredient,
} from '../shared/types/types';
import type { PhotoActions } from './components/PhotoPicker';
import MyIngredients from './MyIngredients';
import IngredientDetail from './IngredientDetail';
import MyMeals from './MyMeals';
import type { DetailEditorHandle } from './components/DetailEditorHandle';
import MyJournal from './MyJournal';
import { DeviceDiaryNotice, GuestProfile, GuestRecipes } from './GuestPages';
import { SAMPLE_RECIPES } from './utils/sampleRecipes';
import { deviceJournal } from './journal/journalStore';
import { AccountGateContext, type AccountGate } from './auth/AccountGate';
import { GuestAccountContext } from './auth/guestAccount';
import GuestNotice from './components/GuestNotice';
import {
    moveDeviceData,
    removeDeviceFood,
    saveDeviceFood,
    useDeviceFoods,
} from './services/deviceData';
import { holdPendingSave } from './services/pendingSave';
import Profile from './Profile';
import RecipeDetail, { type RecipeNameEditor } from './RecipeDetail';
import CreateRecipe from './CreateRecipe';
import {
    getRecipe,
    saveRecipe,
    setRecipePhotos,
    updateRecipe,
} from './services/recipeService';
import { withNewPhotos } from './services/photoService';
import { opensCardsInNewTab } from './navigation/newTab';
import { resetKeyboardRoom } from './utils/revealAboveKeyboard';
import { PAGE_SCROLLER, pageScroller } from './utils/pageScroll';
import { animate, MOTION } from './utils/motion';
import MealMakerForm from './meal-generator/components/MealMakerForm';
import SiteFooter from './navigation/SiteFooter';
import { useContentEdge } from './navigation/useContentEdge';
import { MealMakerIntro } from './meal-generator/components/MealMakerIntro';
import './meal-generator/MealMaker.css';
import MealResult from './meal-generator/components/MealResult';
import { useAuth } from './auth/useAuth';
import { useAccountTheme } from './settings';
import { applyTheme } from './themes';
import { mealPreferencesEnabled } from './features';
import AuthLoading from './auth/AuthLoading';
import AccountRequiredDialog from './auth/AccountRequiredDialog';
import {
    useGuestAccess,
    type AccountRequiredAction,
} from './auth/useGuestAccess';
import {
    getUserIngredients,
    saveUserIngredient as saveUserIngredientToDB,
    updateUserIngredient as updateUserIngredientInDB,
    setUserIngredientPhotos,
    deleteUserIngredients as deleteUserIngredientsInDB,
} from './services/ingredientService';
import type { Recipe } from '../shared/types/recipe';
import NutritionDialog from './meal-generator/components/NutritionDialog';
import AddIngredient, { type IngredientPhoto } from './AddIngredient';
import {
    isUserIngredient,
    mergeIngredientNutrition,
    needsMacroNutrition,
    normalizeIngredientName,
} from './utils/Ingredient';
import { getIngredientNutrition } from './services/micronutrientService';
import LoadingSpinner from './components/LoadingSpinner';
import cookingLoader from './assets/animations/cooking-loader.svg';
import { IngredientCollectionContext } from './ingredients/IngredientCollectionContext';
import Brand from './components/Brand';
import { useUndoToast } from './hooks/useUndoToast';
import MealPhotoPage from './meal-generator/components/MealPhotoPage';
import {
    prunePhotos,
    renameInPhotos,
    withCorrectedPhotoName,
    type MealPhoto,
} from './meal-generator/mealPhotos';
import { findCommonQuickAddIngredient } from './meal-generator/components/commonQuickAddIngredients';
import {
    updateJournalEntryIngredients,
    updateJournalEntryName,
} from './services/journalService';

function findIngredientByName<T extends IngredientInfo>(
    ingredients: T[],
    name: string,
): T | undefined {
    const normalizedName = normalizeIngredientName(name);
    return ingredients.find(
        (ingredient) =>
            normalizeIngredientName(ingredient.name) === normalizedName,
    );
}

/** Shared so a guest's empty list keeps one identity across renders. */
const NO_INGREDIENTS: UserIngredient[] = [];

function initialPage(): Page {
    return routeFromPath(window.location.pathname)?.page ?? 'meal-maker';
}

/** How far a page scrolls before reading down hides the header. */
const HEADER_HIDE_AFTER = 120;

function App() {
    // Where the content column starts, for the wide screens' ‹ (App.css).
    const [appElement, setAppElement] = useState<HTMLDivElement | null>(null);
    const { user, loading, signOut } = useAuth();
    // Donations or Meal Maker Plus (switched from Profile by the owner).
    const paymentModel = usePaymentModel();
    // The account's theme (Profile › Theme), on any device it signs in on.
    const accountTheme = useAccountTheme();
    useLayoutEffect(() => {
        if (accountTheme) applyTheme(accountTheme);
    }, [accountTheme]);
    const guestAccess = useGuestAccess({
        authenticated: Boolean(user),
        authLoading: loading,
    });

    const [currentPage, setCurrentPage] = useState<Page>(initialPage);
    useContentEdge(appElement, currentPage);
    const [pageDirection, setPageDirection] = useState<
        'none' | 'right' | 'left'
    >('none');

    const [ingredients, setIngredients] = useState<string[]>(
        guestAccess.initialDraft.ingredients,
    );
    const [selectedIngredientIndex, setSelectedIngredientIndex] = useState<
        number | null
    >(null);

    const [loadedUserIngredients, setUserIngredients] = useState<
        UserIngredient[]
    >([]);
    const userId = user?.id;
    // Saved ingredients belong to the signed-in account: a session that ends
    // without Sign out (expiry, another tab) must not leave them in search
    // results or as ★ for a guest.
    const userIngredients = userId ? loadedUserIngredients : NO_INGREDIENTS;
    // Someone not signed in keeps a diary and starred foods on this device
    // (moved into the account once they sign in).
    const deviceFoods = useDeviceFoods();
    // A guest's changes to a sample recipe, kept while the page is open.
    const [guestRecipeEdits, setGuestRecipeEdits] = useState<
        Record<string, Recipe>
    >({});
    // Bumped when a guest's diary has moved in, so My Diary shows it.
    const [journalRefreshKey, setJournalRefreshKey] = useState(0);
    const guestJournal = useMemo(
        () => (userId ? undefined : deviceJournal()),
        [userId],
    );
    const [ingredientsRefreshing, setIngredientsRefreshing] = useState(false);
    const [ingredientsRefreshError, setIngredientsRefreshError] = useState('');
    const ingredientsRefreshPending = useRef(false);
    const ingredientsRequestId = useRef(0);
    // The saved food on its page; its address (/my-foods/<id>) may name it.
    const [selectedSavedIngredientId, setSelectedSavedIngredientId] = useState(
        () => {
            const route = routeFromPath(window.location.pathname);
            return route?.page === 'ingredient-detail' ? route.id : undefined;
        },
    );
    const [addIngredientDraft, setAddIngredientDraft] =
        useState<IngredientInfo>();
    const [addIngredientReferencePhoto, setAddIngredientReferencePhoto] =
        useState<IngredientPhoto>();
    const [ingredientEditor, setIngredientEditor] = useState({
        editing: false,
        saving: false,
    });
    const [recipeNameEditor, setRecipeNameEditor] =
        useState<RecipeNameEditor | null>(null);
    // ✕ / ✓ for a My Diary meal being edited.
    const [diaryEditActions, setDiaryEditActions] =
        useState<HeaderEditActions | null>(null);
    const isEditingIngredient =
        currentPage === 'add-ingredient' ||
        (currentPage === 'ingredient-detail' && ingredientEditor.editing);
    const [updatedRecipes, setUpdatedRecipes] = useState<
        Record<string, Recipe>
    >({});
    const [recipesRefreshKey, setRecipesRefreshKey] = useState(0);
    const [createdRecipes, setCreatedRecipes] = useState<Recipe[]>([]);
    const [hasVisitedRecipes, setHasVisitedRecipes] = useState(
        currentPage === 'my-recipes',
    );
    const [hasVisitedPlan, setHasVisitedPlan] = useState(
        currentPage === 'my-journal',
    );

    useEffect(() => {
        const { pathname } = window.location;
        const route = routeFromPath(pathname);
        const page = mainPageFromPath(pathname) ?? 'meal-maker';
        if (!route || route.page === page) {
            // A shared meal's link stays in the address bar, as shared
            // pages' do, to reload, bookmark or pass on.
            const path = mealShareIdFromPath(pathname)
                ? pathname
                : mainPagePaths[page];
            window.history.replaceState({ page }, '', path);
            return;
        }
        // A sub-page's own address (a recipe, or a new one): a reload
        // keeps its entry; opened fresh, its tab goes under it so Back
        // returns there.
        if (window.history.state?.page === route.page) return;
        window.history.replaceState({ page }, '', mainPagePaths[page]);
        window.history.pushState(
            { page: route.page, id: route.id },
            '',
            pathname,
        );
    }, []);
    const ingredientDetailRef = useRef<DetailEditorHandle>(null);
    const pendingIngredientEdit = useRef(false);
    const ingredientListScroll = useRef(0);
    const mealMakerScroll = useRef(0);
    const previousPage = useRef<Page>(currentPage);
    /** Where each tab was scrolled, so switching back returns there. */
    const tabScroll = useRef<Partial<Record<Page, number>>>({});
    const scrollOwner = useRef<Page>(currentPage);
    useEffect(() => {
        let lastTop = 0;
        const record = (event: Event) => {
            if (
                event.target instanceof HTMLElement &&
                event.target.matches(PAGE_SCROLLER)
            ) {
                const top = event.target.scrollTop;
                tabScroll.current[scrollOwner.current] = top;
                const app = event.target.parentElement;
                // A sub-page's bar shows its divider only once scrolled.
                app?.toggleAttribute('data-scrolled', top > 0);
                // Reading down a page puts the header away and scrolling
                // back up brings it back (CSS uses it on wide recipe
                // pages); a scripted scroll (to the tabs) leaves it be.
                // On Create only the meal puts it away (phones, App.css),
                // once it reaches the top: never the landing or the form.
                const meal =
                    app?.dataset.page === 'meal-maker' &&
                    app.querySelector('.meal-maker-result');
                const beforeMeal =
                    app?.dataset.page === 'meal-maker' &&
                    (!meal || meal.getBoundingClientRect().top > 80);
                if (beforeMeal) app?.removeAttribute('data-header-hidden');
                else if (!event.target.hasAttribute('data-scripted-scroll')) {
                    if (top > lastTop + 4 && top > HEADER_HIDE_AFTER)
                        app?.setAttribute('data-header-hidden', '');
                    else if (top < lastTop - 4 || top <= HEADER_HIDE_AFTER)
                        app?.removeAttribute('data-header-hidden');
                }
                lastTop = top;
            }
        };
        document.addEventListener('scroll', record, {
            capture: true,
            passive: true,
        });
        return () =>
            document.removeEventListener('scroll', record, { capture: true });
    }, []);
    // Nutrition edits kept for this meal when "Save to Ingredients" is unchecked.
    const [thisMealIngredients, setThisMealIngredients] = useState<
        IngredientInfo[]
    >(guestAccess.initialDraft.ingredientNutrition);

    const [caloriesGoal, setCaloriesGoal] = useState<number | undefined>(
        guestAccess.initialDraft.caloriesGoal,
    );
    const [proteinGramsGoal, setProteinGramsGoal] = useState<
        number | undefined
    >(guestAccess.initialDraft.proteinGramsGoal);
    const [mealPhotos, setMealPhotos] = useState<MealPhoto[]>([]);
    const [openPhotoId, setOpenPhotoId] = useState<string>();
    const openPhoto = mealPhotos.find((photo) => photo.id === openPhotoId);
    const photoUndo = useUndoToast();
    const [mealPreferences, setMealPreferences] = useState<MealPreference[]>(
        guestAccess.initialDraft.mealPreferences ?? [],
    );

    const [meal, setMeal] = useState<GenerateMealResponse | undefined>(
        guestAccess.initialDraft.meal,
    );
    const [originalMeal, setOriginalMeal] = useState<
        GenerateMealResponse | undefined
    >(guestAccess.initialDraft.originalMeal);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<AppError>();
    // A meal shared from Create (/m/<id>): opened on Create, filled in.
    const [sharedMealId, setSharedMealId] = useState(() =>
        mealShareIdFromPath(window.location.pathname),
    );

    // Recipe opened from the My Meals list; shown on the detail page.
    const [selectedRecipe, setSelectedRecipe] = useState<Recipe | undefined>();
    // The recipe the address names (/my-recipes/<id>), loaded when opened
    // by its address rather than from the list.
    const [routeRecipeId, setRouteRecipeId] = useState(() => {
        const route = routeFromPath(window.location.pathname);
        return route?.page === 'recipe-detail' ? route.id : undefined;
    });
    // A recipe or food opened in a new tab may be changed there: its list
    // reloads quietly when this tab is shown again.
    const cardTabOpened = useRef<'recipe' | 'food' | undefined>(undefined);
    const refreshAfterCardTab = useEffectEvent(() => {
        const opened = cardTabOpened.current;
        cardTabOpened.current = undefined;
        if (opened === 'recipe') setRecipesRefreshKey((current) => current + 1);
        if (opened === 'food') void refreshUserIngredients();
    });
    useEffect(() => {
        function onShow() {
            if (document.visibilityState !== 'visible') return;
            if (cardTabOpened.current) refreshAfterCardTab();
        }
        document.addEventListener('visibilitychange', onShow);
        window.addEventListener('focus', onShow);
        return () => {
            document.removeEventListener('visibilitychange', onShow);
            window.removeEventListener('focus', onShow);
        };
    }, []);
    // A My Diary meal opened as a recipe (it may not be in My Recipes).
    const [planMealRecipe, setPlanMealRecipe] = useState<
        Recipe & { entryId: string }
    >();
    const [editRecipeOnOpen, setEditRecipeOnOpen] = useState(false);

    // Scroll target for the generated recipe; scrolls smoothly once the
    // result has mounted (see the layout effect below).
    const mealResultRef = useRef<HTMLDivElement>(null);
    const pendingMealResultScroll = useRef(false);
    const generatingRef = useRef<HTMLDivElement>(null);
    const mealFormRef = useRef<HTMLDivElement>(null);
    const pendingMealForm = useRef(false);

    useEffect(() => {
        if (!isGenerating) return;
        const frame = window.requestAnimationFrame(() => {
            const target = generatingRef.current;
            if (!target) return;
            target.scrollIntoView({
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
                    .matches
                    ? 'auto'
                    : 'smooth',
                block: 'end',
            });
        });
        return () => window.cancelAnimationFrame(frame);
    }, [isGenerating]);

    useLayoutEffect(() => {
        if (
            isGenerating ||
            !meal ||
            !originalMeal ||
            !pendingMealResultScroll.current
        )
            return;

        const target = mealResultRef.current;
        if (!target) return;

        pendingMealResultScroll.current = false;
        target.scrollIntoView({
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
                .matches
                ? 'auto'
                : 'smooth',
            block: 'start',
        });
        // Waits for the page (a shared meal can arrive before sign-in has
        // loaded and Create is shown).
    }, [isGenerating, meal, originalMeal, loading]);

    // A shared Create meal: its ingredients, goals and preferences fill the
    // form, and the page goes down to the recipe, the form just above it.
    useEffect(() => {
        if (!sharedMealId) return;
        let live = true;
        getShared(sharedMealId).then(
            (shared) => {
                if (!live) return;
                setSharedMealId(undefined);
                if (shared?.kind !== 'meal') {
                    setError({
                        code: 'UNKNOWN_ERROR',
                        message: 'This shared meal isn’t available any more.',
                    });
                    return;
                }
                const { meal: sharedMeal } = shared;
                setMealPhotos([]);
                setIngredients(sharedMeal.ingredients);
                setThisMealIngredients(sharedMeal.ingredientNutrition);
                setCaloriesGoal(sharedMeal.caloriesGoal);
                setProteinGramsGoal(sharedMeal.proteinGramsGoal);
                setMealPreferences(sharedMeal.mealPreferences ?? []);
                pendingMealResultScroll.current = true;
                setMeal(sharedMeal.meal);
                setOriginalMeal(sharedMeal.originalMeal ?? sharedMeal.meal);
            },
            () => {
                if (!live) return;
                setSharedMealId(undefined);
                setError({
                    code: 'UNKNOWN_ERROR',
                    message:
                        'The shared meal couldn’t be opened. Please try again.',
                });
            },
        );
        return () => {
            live = false;
        };
    }, [sharedMealId]);

    const scrollToMealForm = useCallback(() => {
        const target = mealFormRef.current?.parentElement;
        mealFormRef.current?.focus({ preventScroll: true });
        target?.scrollIntoView({
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
                .matches
                ? 'auto'
                : 'smooth',
            block: 'start',
        });
    }, []);
    useLayoutEffect(() => {
        if (currentPage === 'meal-maker' && pendingMealForm.current) {
            scrollToMealForm();
            pendingMealForm.current = false;
        }
    }, [currentPage, scrollToMealForm]);
    function navigateToMeal() {
        if (currentPage === 'meal-maker') scrollToMealForm();
        else {
            pendingMealForm.current = true;
            navigateToPage('meal-maker');
        }
    }

    const isMealMaker = currentPage === 'meal-maker';
    const isIngredientsPage =
        currentPage === 'my-ingredients' ||
        subPageParent[currentPage] === 'my-ingredients';
    const usesIngredientsTheme =
        currentPage === 'my-ingredients' ||
        currentPage === 'ingredient-detail' ||
        currentPage === 'add-ingredient';
    const usesCollectionTheme =
        usesIngredientsTheme ||
        currentPage === 'my-recipes' ||
        currentPage === 'my-journal' ||
        currentPage === 'profile';
    const selectedSavedIngredient = userIngredients.find(
        ({ ingredientId }) => ingredientId === selectedSavedIngredientId,
    );
    const isRecipesPage =
        currentPage === 'my-recipes' ||
        subPageParent[currentPage] === 'my-recipes';

    useLayoutEffect(() => {
        const scroller = pageScroller();
        scrollOwner.current = currentPage;
        // Arriving at a main tab: from another tab, from another tab's
        // sub-page, or Back from its own (a recipe → My Recipes). All pages
        // share one scroller, so the tab opens where it was left (the top the
        // first time), with no keyboard room kept from the page before.
        // Meal Maker keeps its form scroll and My Foods its own restore below.
        const previousTab =
            pageConfig[previousPage.current].type === 'main'
                ? previousPage.current
                : subPageParent[previousPage.current];
        const arrivedAtTab =
            previousPage.current !== currentPage &&
            pageConfig[currentPage].type === 'main' &&
            previousTab !== undefined;
        const switchedTab = arrivedAtTab && previousTab !== currentPage;
        const restoresTab =
            arrivedAtTab &&
            currentPage !== 'meal-maker' &&
            (switchedTab || currentPage !== 'my-ingredients');
        if (switchedTab || restoresTab) resetKeyboardRoom();
        if (restoresTab && scroller) {
            scroller.scrollTop = tabScroll.current[currentPage] ?? 0;
        } else if (scroller && currentPage === 'meal-photo') {
            scroller.scrollTop = 0;
        } else if (
            scroller &&
            currentPage === 'meal-maker' &&
            previousPage.current === 'meal-photo'
        ) {
            // Back where the photo was tapped.
            scroller.scrollTop = mealMakerScroll.current;
        } else if (
            scroller &&
            (currentPage === 'ingredient-detail' ||
                currentPage === 'add-ingredient')
        ) {
            scroller.scrollTop = 0;
            scroller
                .querySelector<HTMLElement>('.ingredient-detail')
                ?.focus({ preventScroll: true });
        } else if (
            scroller &&
            currentPage === 'my-ingredients' &&
            (previousPage.current === 'ingredient-detail' ||
                previousPage.current === 'add-ingredient')
        ) {
            scroller.scrollTop = ingredientListScroll.current;
            const trigger =
                previousPage.current === 'ingredient-detail'
                    ? document.getElementById(
                          `saved-ingredient-${selectedSavedIngredientId}`,
                      )
                    : document.querySelector<HTMLElement>(
                          '.ingredients-add-button',
                      );
            trigger?.focus({ preventScroll: true });
        } else if (
            scroller &&
            previousPage.current !== currentPage &&
            pageConfig[currentPage].type === 'sub'
        ) {
            // Any other page opens at its top, not where the page before
            // it was scrolled (all pages share one scroller).
            resetKeyboardRoom();
            scroller.scrollTop = 0;
        }
        // Sub-pages slide (page-transition-left / -right); any other page
        // change, such as a tab, fades in. Opacity only: a transform here
        // would break fixed and sticky children.
        if (
            previousPage.current !== currentPage &&
            !scroller?.matches('.page-transition-left, .page-transition-right')
        ) {
            animate(
                scroller?.querySelector('.page-content'),
                [{ opacity: 0.35 }, { opacity: 1 }],
                { duration: MOTION.fade, easing: 'ease-out' },
            );
        }
        if (previousPage.current !== currentPage)
            scroller?.parentElement?.removeAttribute('data-header-hidden');
        previousPage.current = currentPage;
    }, [currentPage, selectedSavedIngredientId]);

    useLayoutEffect(() => {
        if (
            currentPage !== 'ingredient-detail' ||
            !pendingIngredientEdit.current
        )
            return;
        if (!ingredientDetailRef.current) return;
        pendingIngredientEdit.current = false;
        ingredientDetailRef.current.edit();
    }, [currentPage, selectedSavedIngredientId]);

    // Something kept from a shared recipe or day before signing up (Google
    // and the email link come back here): saved once signed in, then shown.
    const [pendingSaved, setPendingSaved] = useState<{
        key: number;
        message: string;
    }>();
    const finishPendingSave = useEffectEvent(async () => {
        const item = takePendingSave();
        if (!item) return;
        let message: string;
        try {
            const saved = await savePending(item);
            message = saved.message;
            if (item.kind === 'recipe')
                setRecipesRefreshKey((current) => current + 1);
            if (item.kind === 'ingredient') void refreshUserIngredients();
            const page = mainPageFromPath(saved.path);
            if (page) navigateToPage(page);
        } catch {
            message = 'Could not save what you kept. Please try again.';
        }
        setPendingSaved((current) => ({
            key: (current?.key ?? 0) + 1,
            message,
        }));
    });
    useEffect(() => {
        if (userId) void Promise.resolve().then(finishPendingSave);
    }, [userId]);

    // A guest's diary and starred foods move into the account they sign in
    // to (as Duolingo saves a guest's progress), then the pages reload.
    const moveGuestData = useEffectEvent(async () => {
        let message: string | undefined;
        try {
            message = await moveDeviceData();
            if (!message) return;
            void refreshUserIngredients();
            setJournalRefreshKey((current) => current + 1);
        } catch {
            message =
                'Could not move your diary to your account. We’ll try again.';
        }
        setPendingSaved((current) => ({
            key: (current?.key ?? 0) + 1,
            message,
        }));
    });
    useEffect(() => {
        if (userId) void Promise.resolve().then(moveGuestData);
    }, [userId]);

    const refreshUserIngredients = useCallback(async () => {
        if (!userId || ingredientsRefreshPending.current) return;
        ingredientsRefreshPending.current = true;
        const requestId = ++ingredientsRequestId.current;
        setIngredientsRefreshing(true);
        setIngredientsRefreshError('');
        try {
            const saved = await getUserIngredients();
            if (requestId === ingredientsRequestId.current)
                setUserIngredients(saved);
        } catch {
            if (requestId === ingredientsRequestId.current)
                setIngredientsRefreshError(
                    'Could not refresh your ingredients.',
                );
        } finally {
            ingredientsRefreshPending.current = false;
            setIngredientsRefreshing(false);
        }
    }, [userId]);
    useEffect(() => {
        if (!userId) return;
        const requestId = ++ingredientsRequestId.current;
        let active = true;

        async function loadIngredients() {
            let loaded: UserIngredient[] = [];
            try {
                loaded = await getUserIngredients();
                if (active && requestId === ingredientsRequestId.current)
                    setUserIngredients(loaded);
            } catch (error) {
                if (active) console.error(error);
            }
            // A food opened by its address that isn't among this account's
            // saved foods leaves for My Foods.
            const route = routeFromPath(window.location.pathname);
            if (
                active &&
                route?.page === 'ingredient-detail' &&
                !loaded.some(({ ingredientId }) => ingredientId === route.id)
            ) {
                window.history.replaceState(
                    { page: 'my-ingredients' },
                    '',
                    mainPagePaths['my-ingredients'],
                );
                setCurrentPage('my-ingredients');
            }
        }

        void loadIngredients();
        return () => {
            active = false;
        };
    }, [userId]);

    // Restore the page represented by the URL or a still-mounted detail entry.
    useEffect(() => {
        function handlePopState() {
            const mainPage =
                mainPageFromPath(window.location.pathname) ?? 'meal-maker';
            const detailPage = window.history.state?.page as Page | undefined;
            const id = window.history.state?.id as string | undefined;
            const canRestoreDetail =
                detailPage &&
                subPageParent[detailPage] === mainPage &&
                (detailPage !== 'recipe-detail' || selectedRecipe || id) &&
                (detailPage !== 'plan-meal-detail' || planMealRecipe) &&
                (detailPage !== 'meal-photo' || openPhoto) &&
                (detailPage !== 'ingredient-detail' ||
                    selectedSavedIngredientId ||
                    id);
            const nextPage = canRestoreDetail ? detailPage : mainPage;
            if (nextPage === 'recipe-detail' && id) setRouteRecipeId(id);
            if (nextPage === 'ingredient-detail' && id)
                setSelectedSavedIngredientId(id);
            setPageDirection(
                subPageParent[currentPage] === nextPage ? 'right' : 'none',
            );
            setIngredientEditor({ editing: false, saving: false });
            if (nextPage === 'my-recipes') setHasVisitedRecipes(true);
            if (nextPage === 'my-journal') setHasVisitedPlan(true);
            setCurrentPage(nextPage);
        }

        window.addEventListener('popstate', handlePopState);

        return () => {
            window.removeEventListener('popstate', handlePopState);
        };
    }, [
        currentPage,
        selectedRecipe,
        selectedSavedIngredientId,
        planMealRecipe,
        openPhoto,
    ]);

    // A recipe opened by its address (a reload, a bookmark, a new tab) is
    // loaded; one that is gone, or not this account's, leaves for My
    // Recipes.
    const shownRecipe =
        selectedRecipe &&
        (!routeRecipeId || selectedRecipe.id === routeRecipeId);
    useEffect(() => {
        if (!userId || !routeRecipeId || currentPage !== 'recipe-detail')
            return;
        if (selectedRecipe?.id === routeRecipeId) return;
        let active = true;
        const leave = () => {
            if (!active) return;
            window.history.replaceState(
                { page: 'my-recipes' },
                '',
                mainPagePaths['my-recipes'],
            );
            setRouteRecipeId(undefined);
            setHasVisitedRecipes(true);
            setCurrentPage('my-recipes');
        };
        getRecipe(routeRecipeId).then((recipe) => {
            if (!active) return;
            if (recipe) setSelectedRecipe(recipe);
            else leave();
        }, leave);
        return () => {
            active = false;
        };
    }, [userId, routeRecipeId, currentPage, selectedRecipe?.id]);

    /** Opens `page`; `id` names the recipe or food it shows. */
    function navigateToPage(page: Page, id?: string) {
        const isReturning = subPageParent[currentPage] === page;
        const isAdvancing = subPageParent[page] === currentPage;

        if (isAdvancing) {
            const path = subPagePath(page, id);
            if (page === 'recipe-detail') setRouteRecipeId(id);
            if (window.history.state?.page === page) {
                // A history entry for this sub-page is already current (e.g.
                // after a forward gesture) — reuse it instead of stacking
                // another one.
                window.history.replaceState({ page, id }, '', path);
            } else {
                window.history.pushState({ page, id }, '', path);
            }
        } else if (isReturning) {
            // The in-app back button consumes the entry pushed on the way
            // in; the popstate listener above performs the navigation.
            window.history.back();
            return;
        } else if (pageConfig[page].type === 'main') {
            const path = mainPagePaths[page as MainPage];
            if (window.location.pathname !== path || currentPage !== page)
                window.history.pushState({ page }, '', path);
        }

        setPageDirection(isAdvancing ? 'left' : 'none');

        setIngredientEditor({ editing: false, saving: false });
        if (page === 'my-recipes') setHasVisitedRecipes(true);
        if (page === 'my-journal') setHasVisitedPlan(true);
        setCurrentPage(page);
    }

    function openSavedIngredient(ingredient: UserIngredient, edit = false) {
        ingredientListScroll.current = pageScroller()?.scrollTop ?? 0;
        pendingIngredientEdit.current = edit;
        setIngredientEditor({ editing: false, saving: false });
        setSelectedSavedIngredientId(ingredient.ingredientId);
        navigateToPage('ingredient-detail', ingredient.ingredientId);
    }

    const getIngredientInfoFromStoredData = useCallback(
        (ingredientName: string): IngredientInfo | UserIngredient =>
            findIngredientByName(thisMealIngredients, ingredientName) ??
            findIngredientByName(userIngredients, ingredientName) ?? {
                ...findCommonQuickAddIngredient(ingredientName),
                name: ingredientName,
            },
        [thisMealIngredients, userIngredients],
    );

    async function updateUserIngredient(
        ingredientId: string,
        updatedIngredient: UserIngredient,
    ) {
        // update database user ingredients
        const updated = await updateUserIngredientInDB(
            ingredientId,
            updatedIngredient,
        );

        // update local copy of user ingredients
        setUserIngredients((userIngredients) =>
            userIngredients.map((userIngredient) =>
                userIngredient.ingredientId === updated.ingredientId
                    ? updated
                    : userIngredient,
            ),
        );
    }

    /** Saves a saved food's photos and shows them. */
    async function changeIngredientPhotos(
        ingredientId: string,
        next: PhotoSet,
    ) {
        await setUserIngredientPhotos(ingredientId, next);
        setUserIngredients((current) =>
            current.map((ingredient) =>
                ingredient.ingredientId === ingredientId
                    ? { ...ingredient, ...next }
                    : ingredient,
            ),
        );
    }

    function ingredientPhotoActions(ingredient: UserIngredient): PhotoActions {
        return {
            add: async (photos) =>
                changeIngredientPhotos(
                    ingredient.ingredientId,
                    await withNewPhotos(ingredient, photos),
                ),
            change: (next) =>
                changeIngredientPhotos(ingredient.ingredientId, next),
        };
    }

    /** Saves a recipe's photos and shows them. */
    async function changeRecipePhotos(recipe: Recipe, next: PhotoSet) {
        if (!recipe.id) throw new Error('This meal has not been saved yet.');
        const id = recipe.id;
        await setRecipePhotos(id, next);
        const withPhotos = (current: Recipe) => ({ ...current, ...next });
        setSelectedRecipe((current) =>
            current?.id === id ? withPhotos(current) : current,
        );
        setUpdatedRecipes((current) => ({
            ...current,
            [id]: withPhotos(current[id] ?? recipe),
        }));
    }

    function recipePhotoActions(recipe: Recipe): PhotoActions {
        return {
            add: async (photos) =>
                changeRecipePhotos(recipe, await withNewPhotos(recipe, photos)),
            change: (next) => changeRecipePhotos(recipe, next),
        };
    }

    async function saveMealChanges(recipe: Recipe) {
        if (!recipe.id) throw new Error('This meal has not been saved yet.');
        const id = recipe.id;
        const saved = await updateRecipe(id, recipe);
        setSelectedRecipe(saved);
        setUpdatedRecipes((current) => ({ ...current, [id]: saved }));
        return saved;
    }

    async function createRecipe(recipe: Parameters<typeof saveRecipe>[0]) {
        const created = await saveRecipe(recipe);
        // Shown on My Recipes at once, without reloading the list.
        setCreatedRecipes((current) => [created, ...current]);
        navigateToPage('my-recipes');
    }

    /** Saves ingredient edits from a plan meal's recipe page to the plan. */
    async function savePlanMeal(recipe: Recipe): Promise<Recipe> {
        if (!planMealRecipe) return recipe;
        // Recipe Detail saves one section at a time: the name or the
        // ingredients. Either way only the plan entry changes.
        const entry =
            recipe.recipeName !== planMealRecipe.recipeName
                ? await updateJournalEntryName(
                      planMealRecipe.entryId,
                      recipe.recipeName,
                  )
                : await updateJournalEntryIngredients(
                      planMealRecipe.entryId,
                      recipe.ingredients,
                  );
        const updated = {
            ...planMealRecipe,
            recipeName: entry.mealName,
            ingredients: entry.ingredients,
        };
        setPlanMealRecipe(updated);
        return updated;
    }

    async function createUserIngredient(ingredient: IngredientInfo) {
        // update database user ingredients
        const created = await saveUserIngredientToDB(ingredient);
        // update local copy of user ingredients
        setUserIngredients((userIngredients) => [...userIngredients, created]);
        return created;
    }

    async function deleteUserIngredients(ids: string[]) {
        const deleted = await deleteUserIngredientsInDB(ids);
        const deletedIds = new Set(deleted);
        setUserIngredients((userIngredients) =>
            userIngredients.filter(
                ({ ingredientId }) => !deletedIds.has(ingredientId),
            ),
        );
        return deleted;
    }

    async function saveSheetIngredient(ingredient: IngredientInfo) {
        const existing = isUserIngredient(ingredient)
            ? userIngredients.find(
                  ({ ingredientId }) =>
                      ingredientId === ingredient.ingredientId,
              )
            : findIngredientByName(userIngredients, ingredient.name);
        if (existing) {
            await updateUserIngredient(existing.ingredientId, {
                ...existing,
                ...ingredient,
                ingredientId: existing.ingredientId,
            });
        } else {
            await createUserIngredient(ingredient);
        }
    }

    async function handleIngredientSave(
        edited: UserIngredient | IngredientInfo,
        saveToUserIngredients: boolean,
    ) {
        if (selectedIngredientIndex === null) return;
        const currentName = ingredients[selectedIngredientIndex];
        const savedIngredient = withCorrectedPhotoName(edited, {
            currentName,
            previousFdcId:
                getIngredientInfoFromStoredData(currentName).nutritionSource
                    ?.fdcId,
            ingredients,
            photos: mealPhotos,
        });

        try {
            // Edits to a saved ingredient also update My Foods.
            if (saveToUserIngredients && user) {
                if (isUserIngredient(savedIngredient)) {
                    await updateUserIngredient(
                        savedIngredient.ingredientId,
                        savedIngredient,
                    );
                } else {
                    await createUserIngredient(savedIngredient);
                }
            }
            // Preserve edited values in this meal even when a local override
            // existed before the ingredient was saved or removed.
            setThisMealIngredients((current) => {
                const originalName = ingredients[selectedIngredientIndex];
                const matches = (ingredient: IngredientInfo) =>
                    normalizeIngredientName(ingredient.name) ===
                        normalizeIngredientName(originalName) ||
                    normalizeIngredientName(ingredient.name) ===
                        normalizeIngredientName(savedIngredient.name);
                return current.some(matches)
                    ? current.map((ingredient) =>
                          matches(ingredient) ? savedIngredient : ingredient,
                      )
                    : [...current, savedIngredient];
            });

            // Always update the current meal ingredient
            const renamedFrom = ingredients[selectedIngredientIndex];
            if (renamedFrom !== undefined)
                setMealPhotos((photos) =>
                    renameInPhotos(photos, renamedFrom, savedIngredient.name),
                );
            setIngredients((ingredientNames) =>
                ingredientNames.map((ingredientName, index) =>
                    index === selectedIngredientIndex
                        ? savedIngredient.name
                        : ingredientName,
                ),
            );
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async function handleIngredientRename(
        renamed: IngredientInfo,
        saveToUserIngredients: boolean,
    ) {
        if (selectedIngredientIndex === null) return;
        const key = normalizeIngredientName(renamed.name);
        if (
            ingredients.some(
                (name, index) =>
                    index !== selectedIngredientIndex &&
                    normalizeIngredientName(name) === key,
            )
        )
            throw new Error(`${renamed.name} is already in your ingredients.`);
        if (saveToUserIngredients) await saveSheetIngredient(renamed);
        await handleIngredientSave(renamed, false);
    }

    /** Changes the chips; a photo goes once none of its chips are left. */
    function changeIngredients(next: string[]) {
        setIngredients(next);
        setMealPhotos((photos) => prunePhotos(photos, next));
    }

    function removeIngredient(ingredientName: string) {
        removeIngredients([ingredientName]);
    }

    function removeIngredients(names: string[]) {
        const removed = new Set(names);
        setIngredients((ingredients) =>
            ingredients.filter((ingredient) => !removed.has(ingredient)),
        );
        setMealPhotos((photos) =>
            prunePhotos(
                photos,
                ingredients.filter((ingredient) => !removed.has(ingredient)),
            ),
        );
        setThisMealIngredients((ingredients) =>
            ingredients.filter((ingredient) => !removed.has(ingredient.name)),
        );
    }

    /** The meal's ingredients found in a photo. */
    function photoFoods(photo: MealPhoto) {
        const own = new Set(photo.ingredients.map(normalizeIngredientName));
        return ingredients.filter((name) =>
            own.has(normalizeIngredientName(name)),
        );
    }

    function openMealPhoto(id: string) {
        mealMakerScroll.current = pageScroller()?.scrollTop ?? 0;
        setOpenPhotoId(id);
        navigateToPage('meal-photo');
    }

    function removePhotoFood(photo: MealPhoto, name: string) {
        removeIngredient(name);
        // Its last food gone, the photo goes too: back to Meal Maker.
        if (photoFoods(photo).every((food) => food === name))
            navigateToPage('meal-maker');
    }

    /**
     * Removes a photo with its foods, at once like a chip, and offers Undo
     * since it can take many foods with it.
     */
    function removeMealPhoto(photo: MealPhoto) {
        const foods = photoFoods(photo);
        const removed = new Set(foods);
        const nutrition = thisMealIngredients.filter((ingredient) =>
            removed.has(ingredient.name),
        );
        const index = mealPhotos.findIndex((shown) => shown.id === photo.id);
        removeIngredients(foods);
        setMealPhotos((photos) =>
            photos.filter((shown) => shown.id !== photo.id),
        );
        if (currentPage === 'meal-photo') navigateToPage('meal-maker');
        photoUndo.show('Photo removed.', () => {
            setIngredients((current) => [
                ...current,
                ...foods.filter((name) => !current.includes(name)),
            ]);
            setThisMealIngredients((current) => [
                ...current,
                ...nutrition.filter(
                    (ingredient) =>
                        !current.some((item) => item.name === ingredient.name),
                ),
            ]);
            setMealPhotos((photos) =>
                photos.some((shown) => shown.id === photo.id)
                    ? photos
                    : [
                          ...photos.slice(0, index),
                          photo,
                          ...photos.slice(index),
                      ],
            );
        });
    }

    /** A chip's matched food, from this meal's nutrition or My Foods. */
    function mealIngredientFoodId(name: string) {
        const key = normalizeIngredientName(name);
        const named = (food: { name: string }) =>
            normalizeIngredientName(food.name) === key;
        return (
            thisMealIngredients.find(named)?.nutritionSource?.fdcId ??
            userIngredients.find(named)?.nutritionSource?.fdcId
        );
    }

    function cacheMealIngredientNutritionByName(
        name: string,
        nutrition: IngredientInfo,
    ) {
        const enriched = { ...nutrition, name };
        const key = normalizeIngredientName(name);
        setThisMealIngredients((current) =>
            current.some(
                (ingredient) =>
                    normalizeIngredientName(ingredient.name) === key,
            )
                ? current.map((ingredient) =>
                      normalizeIngredientName(ingredient.name) === key
                          ? enriched
                          : ingredient,
                  )
                : [...current, enriched],
        );
    }

    function cacheMealIngredientNutrition(
        index: number,
        nutrition: IngredientInfo,
    ) {
        const name = ingredients[index];
        if (name) cacheMealIngredientNutritionByName(name, nutrition);
    }

    useEffect(() => {
        let active = true;

        ingredients.forEach((name) => {
            const ingredient = getIngredientInfoFromStoredData(name);
            if (!needsMacroNutrition(ingredient)) return;

            void getIngredientNutrition(name)
                .then((nutrition) => {
                    if (!active) return;
                    cacheMealIngredientNutritionByName(
                        name,
                        mergeIngredientNutrition(ingredient, nutrition),
                    );
                })
                .catch((error) => {
                    if (active)
                        console.error(
                            'Ingredient nutrition prefetch failed:',
                            error,
                        );
                });
        });

        return () => {
            active = false;
        };
    }, [ingredients, getIngredientInfoFromStoredData]);

    function openMealIngredient(index: number) {
        setSelectedIngredientIndex(index);
    }

    /**
     * Create as it is, for a link: the meal, and the ingredients, goals
     * and preferences that made it, to change and make one's own.
     */
    function sharedMealOf(
        shown: GenerateMealResponse,
        original: GenerateMealResponse,
    ): SharedMeal {
        return {
            ingredients,
            ingredientNutrition: thisMealIngredients,
            caloriesGoal,
            proteinGramsGoal,
            mealPreferences: mealPreferencesEnabled() ? mealPreferences : [],
            meal: shown,
            originalMeal: original,
        };
    }

    async function handleCreate() {
        // Free accounts make a few meals a week; Plus is unlimited.
        if (!canUse('meal')) return;
        // A meal of one's own: no longer the shared one its link names.
        if (mealShareIdFromPath(window.location.pathname))
            window.history.replaceState(
                window.history.state,
                '',
                mainPagePaths['meal-maker'],
            );
        setIsGenerating(true);
        setMeal(undefined);
        setOriginalMeal(undefined);
        setError(undefined);
        try {
            const input: GenerateMealRequest = {
                ingredients: ingredients.map(getIngredientInfoFromStoredData),
                requirements: {
                    calories: caloriesGoal,
                    proteinGrams: proteinGramsGoal,
                    // Hidden chips (see features.ts) never apply, even
                    // when restored from a saved draft.
                    preferences: mealPreferencesEnabled()
                        ? mealPreferences
                        : [],
                },
            };

            const body = JSON.stringify(input);
            const started = performance.now();
            const response = await fetch('/api/generate-meal', {
                method: 'POST',
                // Signed in, the server counts the meal on the account.
                headers: await apiHeaders(),
                body,
            });

            const payload = await response.json();
            const requestMs = Math.round(performance.now() - started);
            const serverTiming = response.headers?.get('Server-Timing');
            function duration(metric: string): number | null {
                const value = serverTiming
                    ?.split(',')
                    .find((entry) => entry.trim().startsWith(`${metric};`))
                    ?.match(/;\s*dur=(\d+(?:\.\d+)?)/)?.[1];
                return value === undefined ? null : Number(value);
            }

            console.info('Meal generation timing', {
                ingredientCount: input.ingredients.length,
                status: response.status,
                requestMs,
                serverMs: duration('nutrition_lab'),
            });

            // Out of free meals (counted on the account): the Plus prompt.
            if (plusLimitReached(response.status, payload)) return;
            if (!response.ok) throw new Error('Failed to generate meal');

            const mealResponse = payload as GenerateMealResponse;

            if (!Array.isArray(mealResponse.ingredients)) {
                console.error('Unexpected generate-meal response:', payload);
                throw new Error('Invalid meal response');
            }

            recordUse('meal');
            pendingMealResultScroll.current = true;
            setMeal(mealResponse);
            setOriginalMeal(mealResponse);
        } catch (error) {
            console.error(error);
            setError({
                code: 'UNKNOWN_ERROR',
                message:
                    'Something went wrong while generating your meal. Please try again.',
            });
        } finally {
            setIsGenerating(false);
        }
    }

    /** Back to a clean guest workspace after the account is gone. */
    async function handleSignOut() {
        resetWorkspace();
        await signOut();
        guestAccess.showLanding();
    }

    function handleAccountDeleted() {
        resetWorkspace();
        guestAccess.showLanding();
    }

    function resetWorkspace() {
        const scroller = document.querySelector<HTMLElement>(
            '.page-transition-meal-maker',
        );
        if (scroller) scroller.scrollTop = 0;
        window.history.replaceState({ page: 'meal-maker' }, '', '/');
        setCurrentPage('meal-maker');
        setPageDirection('none');
        setUserIngredients([]);
        setIngredients([]);
        setMealPhotos([]);
        setThisMealIngredients([]);
        setSelectedIngredientIndex(null);
        setCaloriesGoal(undefined);
        setProteinGramsGoal(undefined);
        setMealPreferences([]);
        setMeal(undefined);
        setOriginalMeal(undefined);
        setError(undefined);
        guestAccess.reset();
    }

    function findExistingIngredient(name: string): string | undefined {
        return findIngredientByName(userIngredients, name)?.name;
    }

    function requestGuestAccount(action: AccountRequiredAction): boolean {
        if (user) return false;
        guestAccess.requestAccount(action, {
            ingredients,
            ingredientNutrition: thisMealIngredients,
            caloriesGoal,
            proteinGramsGoal,
            mealPreferences,
            meal,
            originalMeal,
        });
        return true;
    }

    // Meal Maker Plus opened by its address (from Pricing) needs an
    // account: a guest is asked to sign up, then lands there. (Send
    // Feedback works for guests too.)
    const askForAccount = useEffectEvent(() => requestGuestAccount('sign-up'));
    useEffect(() => {
        if (
            !loading &&
            !user &&
            currentPage === 'plus' &&
            paymentModel === 'plus'
        )
            askForAccount();
    }, [loading, user, currentPage, paymentModel]);

    function renderMealIngredientSheet() {
        if (selectedIngredientIndex === null) return null;
        return (
            <NutritionDialog
                ingredientInfo={getIngredientInfoFromStoredData(
                    ingredients[selectedIngredientIndex],
                )}
                onClose={() => setSelectedIngredientIndex(null)}
                onSave={handleIngredientSave}
                // Renames the chip (and a saved ingredient, as in
                // My Diary), keeping its nutrition.
                onRename={handleIngredientRename}
                onNutritionResolved={(nutrition) =>
                    cacheMealIngredientNutrition(
                        selectedIngredientIndex,
                        nutrition,
                    )
                }
            />
        );
    }

    /** Meal Maker's photo page, for guests too. */
    function renderMealPhotoPage() {
        if (currentPage !== 'meal-photo' || !openPhoto) return null;
        return (
            <>
                <MealPhotoPage
                    photo={openPhoto}
                    ingredients={ingredients}
                    isSaved={(name) =>
                        Boolean(findIngredientByName(userIngredients, name))
                    }
                    onOpenIngredient={(name) =>
                        setSelectedIngredientIndex(ingredients.indexOf(name))
                    }
                    onRemoveIngredient={(name) =>
                        removePhotoFood(openPhoto, name)
                    }
                    onRemovePhoto={() => removeMealPhoto(openPhoto)}
                    onBack={() => navigateToPage('meal-maker')}
                />
                {renderMealIngredientSheet()}
            </>
        );
    }

    function renderMealMakerWorkspace() {
        return (
            <div className="meal-maker-screen">
                <section className="meal-maker-tool" aria-label="Meal maker">
                    <MealMakerForm
                        ref={mealFormRef}
                        ingredients={ingredients}
                        // A guest's foods starred on this device.
                        savedIngredients={user ? userIngredients : deviceFoods}
                        onIngredientsChange={changeIngredients}
                        onIngredientNutritionSelected={
                            cacheMealIngredientNutritionByName
                        }
                        onRemoveIngredient={removeIngredient}
                        foodIdOf={mealIngredientFoodId}
                        photos={mealPhotos}
                        onPhotosChange={setMealPhotos}
                        onOpenPhoto={openMealPhoto}
                        onRemovePhoto={(id) => {
                            const photo = mealPhotos.find(
                                (shown) => shown.id === id,
                            );
                            if (photo) removeMealPhoto(photo);
                        }}
                        onIngredientClick={openMealIngredient}
                        calories={caloriesGoal}
                        onCaloriesChange={setCaloriesGoal}
                        proteinGrams={proteinGramsGoal}
                        onProteinGramsChange={setProteinGramsGoal}
                        preferences={mealPreferences}
                        onPreferencesChange={setMealPreferences}
                        generating={isGenerating}
                        onCreate={handleCreate}
                    />
                </section>

                {renderMealIngredientSheet()}

                {isGenerating && (
                    <div
                        ref={generatingRef}
                        className="generating-indicator"
                        role="status"
                        aria-live="polite"
                    >
                        <img
                            className="meal-cooking-loader"
                            src={cookingLoader}
                            width={160}
                            height={160}
                            alt=""
                        />
                        <span
                            className="meal-cooking-loader-static"
                            aria-hidden="true"
                        >
                            <LoadingSpinner size="large" />
                        </span>
                        <p className="generating-message">
                            Creating your meal…
                        </p>
                    </div>
                )}

                {sharedMealId && (
                    <div className="generating-indicator" role="status">
                        <LoadingSpinner size="large" />
                        <p className="generating-message">
                            Opening the shared meal…
                        </p>
                    </div>
                )}

                {error?.code === 'UNKNOWN_ERROR' && (
                    <div className="error-message" role="alert">
                        {error.message}
                    </div>
                )}

                {!isGenerating && meal && originalMeal && (
                    <div ref={mealResultRef} className="meal-maker-result">
                        <MealResult
                            meal={meal}
                            originalMeal={originalMeal}
                            onChange={setMeal}
                            share={
                                user
                                    ? (wide) => (
                                          <ShareButton
                                              target={{
                                                  meal: sharedMealOf(
                                                      meal,
                                                      originalMeal,
                                                  ),
                                              }}
                                              title={meal.mealName}
                                              label="Share this meal"
                                              text={wide ? 'Share' : undefined}
                                          />
                                      )
                                    : undefined
                            }
                            layout="listing"
                            onAuthRequired={requestGuestAccount}
                            editableIngredientNutrition
                            onSavedRecipesChange={() =>
                                setRecipesRefreshKey((current) => current + 1)
                            }
                        />
                    </div>
                )}
            </div>
        );
    }

    if (loading) {
        return <AuthLoading />;
    }

    if (!user) {
        // Someone not signed in has every tab, as Airbnb's guests do:
        // Create, My Diary and Foods work (the diary and starred foods kept
        // on this device), My Recipes and Profile ask them to log in; any
        // other address shows Create.
        // A sample recipe opened from My Recipes (by its address too).
        const sampleRecipe =
            currentPage === 'recipe-detail'
                ? (guestRecipeEdits[routeRecipeId ?? ''] ??
                  SAMPLE_RECIPES.find(({ id }) => id === routeRecipeId))
                : undefined;
        const guestFeedback = currentPage === 'feedback';
        // The tip jar, from the Terms and the guest Profile (an old Plus
        // link too, on donations).
        const guestSupport =
            paymentModel === 'donations' &&
            (currentPage === 'donate' || currentPage === 'plus');
        const guestProfilePage = guestFeedback || guestSupport;
        const guestTab: MainPage | undefined =
            currentPage === 'meal-photo'
                ? undefined
                : guestProfilePage
                  ? 'profile'
                  : sampleRecipe
                    ? 'my-recipes'
                    : guestTabs.some(({ page }) => page === currentPage)
                      ? (currentPage as MainPage)
                      : 'meal-maker';
        const guestCreate = guestTab === 'meal-maker' || !guestTab;
        const guestAccount = {
            signIn: () => requestGuestAccount('sign-in'),
            signUp: () => requestGuestAccount('sign-up'),
        };
        // A guest keeping a recipe or a meal photo is asked for an account
        // (the recipe held to save once they have one); foods stay here.
        const guestGate: AccountGate = (item) => {
            if (item?.kind === 'ingredient') return false;
            // Add to My Diary: into the diary kept on this device.
            if (item?.kind === 'meals' && guestJournal) {
                void Promise.all(
                    item.meals.map((meal) => guestJournal.save(meal)),
                )
                    .then(
                        () => 'Added to My Diary.',
                        () => 'Could not add this meal to My Diary.',
                    )
                    .then((message) =>
                        setPendingSaved((current) => ({
                            key: (current?.key ?? 0) + 1,
                            message,
                        })),
                    );
                return true;
            }
            if (item) holdPendingSave(item);
            return requestGuestAccount(
                item?.kind === 'recipe' ? 'save-meal' : 'sign-up',
            );
        };
        return (
            <AccountGateContext value={guestGate}>
                <GuestAccountContext value={guestAccount}>
                    <IngredientCollectionContext
                        value={{
                            ingredients: deviceFoods,
                            save: saveDeviceFood,
                            remove: removeDeviceFood,
                            open: () => navigateToPage('my-ingredients'),
                        }}
                    >
                        <div className="app app-public" data-page={currentPage}>
                            <header
                                className={`page-header page-header-meal-maker page-header-with-tabs${guestCreate || sampleRecipe ? '' : ' page-header-titled-tab'}`}
                            >
                                <div className="page-header-inner">
                                    {(currentPage === 'meal-photo' ||
                                        sampleRecipe ||
                                        guestProfilePage) && (
                                        <button
                                            type="button"
                                            className="page-header-back"
                                            onClick={() =>
                                                navigateToPage(
                                                    sampleRecipe
                                                        ? 'my-recipes'
                                                        : guestProfilePage
                                                          ? 'profile'
                                                          : 'meal-maker',
                                                )
                                            }
                                            aria-label="Back"
                                        >
                                            ‹
                                        </button>
                                    )}
                                    <Brand className="page-header-brand" />
                                    {guestTab && (
                                        <>
                                            <TopNavigation
                                                currentPage={guestTab}
                                                onNavigate={navigateToPage}
                                            />
                                            <div className="page-header-end">
                                                <TopNavigationProfile
                                                    current={
                                                        guestTab === 'profile'
                                                    }
                                                    active={
                                                        guestTab === 'profile'
                                                    }
                                                    onNavigate={navigateToPage}
                                                />
                                            </div>
                                        </>
                                    )}
                                </div>
                            </header>
                            <div
                                className={`page-transition${guestCreate ? ' page-transition-meal-maker' : ''}`}
                            >
                                <main
                                    className={`page-content ${guestCreate ? 'page-content-meal-maker' : 'page-content-saved-collection'}`}
                                >
                                    {guestTab === 'my-ingredients' ? (
                                        <FoodDatabase
                                            savedFoods={deviceFoods}
                                            notice={
                                                <GuestNotice
                                                    account={guestAccount}
                                                    what="foods"
                                                    className="food-database-guest"
                                                />
                                            }
                                        />
                                    ) : guestTab === 'my-journal' &&
                                      guestJournal ? (
                                        <MyJournal
                                            store={guestJournal}
                                            savedIngredients={deviceFoods}
                                            shareable={false}
                                            notice={
                                                <DeviceDiaryNotice
                                                    onSignUp={() =>
                                                        requestGuestAccount(
                                                            'sign-up',
                                                        )
                                                    }
                                                />
                                            }
                                        />
                                    ) : sampleRecipe ? (
                                        <RecipeDetail
                                            key={sampleRecipe.id}
                                            recipe={sampleRecipe}
                                            savedIngredients={deviceFoods}
                                            // Changes stay on the page; ☆ asks
                                            // for an account to keep it.
                                            onSave={async (changed) => {
                                                setGuestRecipeEdits(
                                                    (edits) => ({
                                                        ...edits,
                                                        [sampleRecipe.id!]:
                                                            changed,
                                                    }),
                                                );
                                                return changed;
                                            }}
                                        />
                                    ) : guestTab === 'my-recipes' ? (
                                        <GuestRecipes
                                            onOpen={(recipe) =>
                                                navigateToPage(
                                                    'recipe-detail',
                                                    recipe.id,
                                                )
                                            }
                                            onSignIn={() =>
                                                requestGuestAccount('sign-in')
                                            }
                                            onSignUp={() =>
                                                requestGuestAccount('sign-up')
                                            }
                                        />
                                    ) : guestFeedback ? (
                                        <SendFeedback />
                                    ) : guestSupport ? (
                                        <SupportMealMaker
                                            onOpenFeedback={() =>
                                                navigateToPage('feedback')
                                            }
                                        />
                                    ) : guestTab === 'profile' ? (
                                        <GuestProfile
                                            onOpenFeedback={() =>
                                                navigateToPage('feedback')
                                            }
                                            onOpenSupport={
                                                paymentModel === 'donations'
                                                    ? () =>
                                                          navigateToPage(
                                                              'donate',
                                                          )
                                                    : undefined
                                            }
                                            onSignIn={() =>
                                                requestGuestAccount('sign-in')
                                            }
                                            onSignUp={() =>
                                                requestGuestAccount('sign-up')
                                            }
                                        />
                                    ) : currentPage === 'meal-photo' &&
                                      openPhoto ? (
                                        renderMealPhotoPage()
                                    ) : (
                                        <>
                                            <div className="meal-maker-screen">
                                                <MealMakerIntro
                                                    onTryMealMaker={() =>
                                                        guestAccess.enterMealMaker(
                                                            scrollToMealForm,
                                                        )
                                                    }
                                                    onSignIn={() =>
                                                        requestGuestAccount(
                                                            'sign-in',
                                                        )
                                                    }
                                                    onSignUp={() =>
                                                        requestGuestAccount(
                                                            'sign-up',
                                                        )
                                                    }
                                                />
                                            </div>
                                            {renderMealMakerWorkspace()}
                                        </>
                                    )}
                                </main>
                            </div>
                            {guestTab && (
                                <BottomNavigation
                                    currentPage={guestTab}
                                    onNavigate={navigateToPage}
                                />
                            )}
                            {photoUndo.undoToast}
                            <PlusHost
                                userId={null}
                                onOpenPlus={() =>
                                    requestGuestAccount('sign-up')
                                }
                            />
                            {guestAccess.accountAction && (
                                <AccountRequiredDialog
                                    action={guestAccess.accountAction}
                                    onClose={guestAccess.closeAccountPrompt}
                                />
                            )}
                            {pendingSaved && (
                                <ActionToast
                                    key={pendingSaved.key}
                                    message={pendingSaved.message}
                                    placement="floating"
                                    colors={successToastColors}
                                    onClose={() => setPendingSaved(undefined)}
                                />
                            )}
                        </div>
                    </IngredientCollectionContext>
                </GuestAccountContext>
            </AccountGateContext>
        );
    }

    return (
        <IngredientCollectionContext
            value={{
                ingredients: userIngredients,
                save: saveSheetIngredient,
                remove: async (ingredientId) => {
                    await deleteUserIngredients([ingredientId]);
                },
                open: () => navigateToPage('my-ingredients'),
            }}
        >
            <div className="app" data-page={currentPage} ref={setAppElement}>
                <PageHeader
                    currentPage={currentPage}
                    themed={
                        isMealMaker ||
                        usesCollectionTheme ||
                        currentPage === 'recipe-detail' ||
                        currentPage === 'plan-meal-detail' ||
                        currentPage === 'create-recipe' ||
                        currentPage === 'meal-photo' ||
                        currentPage === 'weekly-report' ||
                        currentPage === 'theme' ||
                        currentPage === 'daily-targets' ||
                        currentPage === 'feedback' ||
                        currentPage === 'plus' ||
                        currentPage === 'donate'
                    }
                    editActions={
                        currentPage === 'my-journal' && diaryEditActions
                            ? diaryEditActions
                            : undefined
                    }
                    editor={
                        isEditingIngredient
                            ? {
                                  formId: 'ingredient-detail-form',
                                  subject: 'ingredient',
                                  saving: ingredientEditor.saving,
                              }
                            : // Set only while a recipe page is renaming.
                              recipeNameEditor
                              ? { ...recipeNameEditor, subject: 'meal' }
                              : undefined
                    }
                    trailing={
                        currentPage === 'recipe-detail' &&
                        shownRecipe &&
                        selectedRecipe?.id ? (
                            <ShareButton
                                className="page-header-share"
                                target={{ recipeId: selectedRecipe.id }}
                                title={selectedRecipe.recipeName}
                                label="Share recipe"
                            />
                        ) : undefined
                    }
                    onBack={() => {
                        const parent = subPageParent[currentPage];
                        if (parent) navigateToPage(parent);
                    }}
                    onEdit={
                        currentPage === 'ingredient-detail'
                            ? () => ingredientDetailRef.current?.edit()
                            : undefined
                    }
                    onNavigate={(page) => {
                        if (page === 'meal-maker') navigateToMeal();
                        else navigateToPage(page);
                    }}
                    onHome={navigateToMeal}
                    email={user?.email ?? undefined}
                    onSignOut={handleSignOut}
                />

                <div
                    className={`page-transition page-transition-${pageDirection}${isMealMaker ? ' page-transition-meal-maker' : ''}`}
                >
                    <main
                        className={`page-content ${isMealMaker ? 'page-content-meal-maker' : usesCollectionTheme ? 'page-content-saved-collection' : ''}`}
                    >
                        {isMealMaker && renderMealMakerWorkspace()}

                        {isIngredientsPage && (
                            <MyIngredients
                                isActive={currentPage === 'my-ingredients'}
                                ingredients={userIngredients}
                                refreshing={ingredientsRefreshing}
                                refreshError={ingredientsRefreshError}
                                onRefresh={() => void refreshUserIngredients()}
                                onDeleteMany={deleteUserIngredients}
                                onSaveFromDatabase={createUserIngredient}
                                onAdd={(ingredient, referencePhoto) => {
                                    setAddIngredientDraft(ingredient);
                                    setAddIngredientReferencePhoto(
                                        referencePhoto,
                                    );
                                    ingredientListScroll.current =
                                        document.querySelector(
                                            '.page-transition',
                                        )?.scrollTop ?? 0;
                                    navigateToPage('add-ingredient');
                                }}
                                onOpen={(ingredient, viaLink) => {
                                    // The card's link opened its new tab;
                                    // the list catches up on return.
                                    if (viaLink) {
                                        cardTabOpened.current = 'food';
                                        return;
                                    }
                                    if (opensCardsInNewTab()) {
                                        cardTabOpened.current = 'food';
                                        window.open(
                                            foodPath(ingredient.ingredientId),
                                            '_blank',
                                            'noopener',
                                        );
                                        return;
                                    }
                                    openSavedIngredient(ingredient);
                                }}
                                onEdit={(ingredient) =>
                                    openSavedIngredient(ingredient, true)
                                }
                            />
                        )}

                        {currentPage === 'ingredient-detail' &&
                            !selectedSavedIngredient && (
                                <div
                                    className="sub-page-loading"
                                    role="status"
                                    aria-label="Loading food"
                                >
                                    <LoadingSpinner size="large" />
                                </div>
                            )}
                        {currentPage === 'ingredient-detail' &&
                            selectedSavedIngredient && (
                                <IngredientDetail
                                    ref={ingredientDetailRef}
                                    ingredient={selectedSavedIngredient}
                                    onUpdate={updateUserIngredient}
                                    onEditorStateChange={setIngredientEditor}
                                    photoActions={ingredientPhotoActions(
                                        selectedSavedIngredient,
                                    )}
                                />
                            )}

                        {currentPage === 'add-ingredient' && (
                            <AddIngredient
                                initialIngredient={addIngredientDraft}
                                referencePhoto={addIngredientReferencePhoto}
                                onBack={() => navigateToPage('my-ingredients')}
                                onSave={async (ingredient) => {
                                    await createUserIngredient(ingredient);
                                }}
                                findExistingIngredient={findExistingIngredient}
                                onEditorStateChange={setIngredientEditor}
                            />
                        )}

                        {(currentPage === 'my-journal' || hasVisitedPlan) && (
                            <MyJournal
                                key={`journal-${user.id}-${journalRefreshKey}`}
                                isActive={currentPage === 'my-journal'}
                                savedIngredients={userIngredients}
                                onEditActionsChange={setDiaryEditActions}
                                onSavedRecipesChange={() =>
                                    setRecipesRefreshKey(
                                        (current) => current + 1,
                                    )
                                }
                                onOpenMeal={(entry) => {
                                    setPlanMealRecipe({
                                        entryId: entry.id,
                                        id: undefined,
                                        userId: user.id,
                                        recipeName: entry.mealName,
                                        ingredients: entry.ingredients,
                                        instructions: [],
                                    });
                                    navigateToPage('plan-meal-detail');
                                }}
                            />
                        )}

                        {currentPage === 'profile' && (
                            <Profile
                                key={`profile-${user.id}`}
                                onSignOut={handleSignOut}
                                onAccountDeleted={handleAccountDeleted}
                                onOpenWeeklyReport={() =>
                                    navigateToPage('weekly-report')
                                }
                                onOpenFeedback={() =>
                                    navigateToPage('feedback')
                                }
                                onOpenPlus={() => navigateToPage('plus')}
                                onOpenSupport={() => navigateToPage('donate')}
                                onOpenTheme={() => navigateToPage('theme')}
                                onOpenDailyTargets={() =>
                                    navigateToPage('daily-targets')
                                }
                            />
                        )}

                        {currentPage === 'theme' && <ThemePage />}

                        {currentPage === 'daily-targets' && (
                            <DailyTargetsPage />
                        )}

                        {currentPage === 'weekly-report' && (
                            <WeeklyReport
                                onOpenPlus={() => navigateToPage('plus')}
                            />
                        )}

                        {/* On donations an old Plus link opens the tip jar. */}
                        {currentPage === 'plus' &&
                            (paymentModel === 'plus' ? (
                                <MealMakerPlus />
                            ) : (
                                <SupportMealMaker
                                    onOpenFeedback={() =>
                                        navigateToPage('feedback')
                                    }
                                />
                            ))}

                        {currentPage === 'donate' && (
                            <SupportMealMaker
                                onOpenFeedback={() =>
                                    navigateToPage('feedback')
                                }
                            />
                        )}

                        {currentPage === 'feedback' && <SendFeedback />}

                        {(isRecipesPage || hasVisitedRecipes) && (
                            <MyMeals
                                key={user.id}
                                isActive={currentPage === 'my-recipes'}
                                updatedRecipes={updatedRecipes}
                                createdRecipes={createdRecipes}
                                onRecipesRefreshed={
                                    Object.keys(updatedRecipes).length ||
                                    createdRecipes.length
                                        ? () => {
                                              setUpdatedRecipes({});
                                              setCreatedRecipes([]);
                                          }
                                        : undefined
                                }
                                refreshKey={recipesRefreshKey}
                                onCreate={() => navigateToPage('create-recipe')}
                                onOpenRecipe={(recipe, viaLink) => {
                                    // The card's link opened its new tab;
                                    // the list catches up on return.
                                    if (viaLink) {
                                        cardTabOpened.current = 'recipe';
                                        return;
                                    }
                                    if (recipe.id && opensCardsInNewTab()) {
                                        cardTabOpened.current = 'recipe';
                                        window.open(
                                            recipePath(recipe.id),
                                            '_blank',
                                            'noopener',
                                        );
                                        return;
                                    }
                                    setEditRecipeOnOpen(false);
                                    setSelectedRecipe(recipe);
                                    navigateToPage('recipe-detail', recipe.id);
                                }}
                                onEditRecipe={(recipe) => {
                                    setEditRecipeOnOpen(true);
                                    setSelectedRecipe(recipe);
                                    navigateToPage('recipe-detail', recipe.id);
                                }}
                            />
                        )}

                        {currentPage === 'recipe-detail' && !shownRecipe && (
                            <div
                                className="sub-page-loading"
                                role="status"
                                aria-label="Loading recipe"
                            >
                                <LoadingSpinner size="large" />
                            </div>
                        )}
                        {currentPage === 'recipe-detail' &&
                            selectedRecipe &&
                            shownRecipe && (
                                <RecipeDetail
                                    key={selectedRecipe.id}
                                    recipe={selectedRecipe}
                                    startInEditMode={editRecipeOnOpen}
                                    savedIngredients={userIngredients}
                                    onSave={saveMealChanges}
                                    onNameEditingChange={setRecipeNameEditor}
                                    photoActions={recipePhotoActions(
                                        selectedRecipe,
                                    )}
                                />
                            )}

                        {renderMealPhotoPage()}

                        {currentPage === 'plan-meal-detail' &&
                            planMealRecipe && (
                                <RecipeDetail
                                    recipe={planMealRecipe}
                                    variant="plan-meal"
                                    savedIngredients={userIngredients}
                                    onSave={savePlanMeal}
                                    onNameEditingChange={setRecipeNameEditor}
                                    onSavedRecipesChange={() =>
                                        setRecipesRefreshKey(
                                            (current) => current + 1,
                                        )
                                    }
                                />
                            )}

                        {currentPage === 'create-recipe' && (
                            <CreateRecipe
                                savedIngredients={userIngredients}
                                onSave={createRecipe}
                                onCancel={() => navigateToPage('my-recipes')}
                                draftKey={user.id}
                            />
                        )}
                    </main>
                    <SiteFooter
                        onNavigate={(page) => {
                            if (page === 'meal-maker') navigateToMeal();
                            else navigateToPage(page);
                        }}
                    />
                </div>
                {pageConfig[currentPage].type === 'main' && (
                    <BottomNavigation
                        currentPage={currentPage}
                        onNavigate={(page) => {
                            if (page === 'meal-maker') navigateToMeal();
                            else navigateToPage(page);
                        }}
                    />
                )}
                {photoUndo.undoToast}
                {pendingSaved && (
                    <ActionToast
                        key={pendingSaved.key}
                        message={pendingSaved.message}
                        placement="floating"
                        colors={successToastColors}
                        onClose={() => setPendingSaved(undefined)}
                    />
                )}
                <PlusHost
                    userId={user.id}
                    onOpenPlus={() => navigateToPage('plus')}
                    onStart={() => navigateToPage('meal-maker')}
                />
            </div>
        </IngredientCollectionContext>
    );
}

export default App;
