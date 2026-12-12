import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type MouseEvent as ReactMouseEvent,
    type PointerEvent as ReactPointerEvent,
    type ReactNode,
} from 'react';
import type { HeaderEditActions } from './navigation/PageHeader';
import type {
    JournalEntry,
    JournalEntryInput,
    MealNote as Note,
} from '../shared/types/journal';
import type { MealIngredient, UserIngredient } from '../shared/types/types';
import LoadingSpinner from './components/LoadingSpinner';
import CollectionContextMenu from './components/CollectionContextMenu';
import {
    contextMenuPosition,
    MENU_WIDTH,
} from './components/contextMenuPosition';
import SwipeableCollectionRow from './components/SwipeableCollectionRow';
import MealMicronutrients from './meal-generator/components/MealMicronutrients';
import NutritionOverview from './meal-generator/components/NutritionOverview';
import {
    addDays,
    dateOfDay,
    displayDay,
    localDateValue,
    relativeDay,
} from './journal/nutrition';
import { subscribeJournalChanges } from './journal/changes';
import PlanCalendar from './journal/PlanCalendar';
import JournalMealIngredients from './journal/JournalMealIngredients';
import { combineFoods } from './journal/foodList';
import DiaryViewTabs, { type DiaryView } from './journal/DiaryViewTabs';
import IngredientSectionRow from './components/IngredientSectionRow';
import {
    calorieScale,
    hasUnavailableNutrition,
    knownNutritionIngredients,
    macroPercentages,
    totalFiber,
    totalNutrition,
} from './utils/nutrition';
import {
    accountJournal,
    withNote,
    type JournalStore,
} from './journal/journalStore';
import { useAccountGate } from './auth/AccountGate';
import { MissingJournalEntryError } from './services/journalErrors';
import ShareButton from './components/ShareButton';
import PullRefreshIndicator from './components/PullRefreshIndicator';
import { usePullToRefresh } from './hooks/usePullToRefresh';
import { useUndoableDelete } from './hooks/useUndoableDelete';
import { afterRender, rowEnter, rowExit, rowFadeIn } from './utils/rowMotion';
import { useUndoToast } from './hooks/useUndoToast';
import { useLongPressReorder } from './hooks/useLongPressReorder';
import { ActionSheetIcon } from './components/ActionSheet';
import ActionToast from './components/ActionToast';
import { successToastColors } from './components/actionToastColors';
import AddMealSheet from './journal/AddMealSheet';
import { recipeServings, servingPortion } from './utils/servings';
import { ingredientPicture } from './utils/foodPicture';
import MealNameField from './journal/MealNameField';
import MealNote from './journal/MealNote';
import { defaultMealName, nextPlanTime } from './journal/planMeal';
import type { Recipe } from '../shared/types/recipe';
import { saveRecipe } from './services/recipeService';
import DuplicateIconPaths from './components/DuplicateIcon';
import { useCalorieBars } from './settings';
import './components/SavedCollection.css';
import './MyJournal.css';
import StarIconPath from './components/StarIcon';
import WeekStrip from './journal/WeekStrip';
import DayTotalsBar from './journal/DayTotalsBar';
import IngredientThumbnail from './meal-generator/components/IngredientThumbnail';
import { useMediaQuery } from './hooks/useMediaQuery';
import { LISTING_QUERY, PHONE_QUERY } from './utils/breakpoints';
import DayStepper from './journal/DayStepper';
import IngredientDragGhost from './journal/IngredientDragGhost';
import FoodRemoveZone from './journal/FoodRemoveZone';
import {
    NEW_MEAL_DROP,
    useIngredientDrag,
    type IngredientDragSource,
} from './journal/useIngredientDrag';

/**
 * A meal at a glance: its calories and, on wide screens, its foods'
 * pictures, overlapping as Airbnb stacks faces.
 */
function MealGlance({ ingredients }: { ingredients: MealIngredient[] }) {
    const known = knownNutritionIngredients(ingredients);
    const shown = ingredients.slice(0, 3);
    return (
        <span className="journal-meal-glance" aria-hidden="true">
            {shown.length > 0 && (
                <span className="journal-meal-glance-pictures">
                    {shown.map((ingredient, index) => (
                        <span key={`${ingredient.name}-${index}`}>
                            <IngredientThumbnail
                                {...ingredientPicture(ingredient)}
                            />
                        </span>
                    ))}
                    {ingredients.length > shown.length && (
                        <span className="journal-meal-glance-more">
                            +{ingredients.length - shown.length}
                        </span>
                    )}
                </span>
            )}
            {known.length > 0 && (
                <span className="journal-meal-glance-kcal">
                    {Math.round(totalNutrition(known).calories)}
                    <small> kcal</small>
                </span>
            )}
        </span>
    );
}

/** A meal menu's height: 44px items plus Delete's divider. */
function mealMenuHeight(items: number) {
    return items * 44 + 19;
}

/** A toast's trailing action, such as View. */
type ToastAction = { label: string; onClick: () => void };

/**
 * Where a held item's menu opens, as iOS context menus sit beside their
 * preview: under the item, else over it, else clear of the finger.
 */
function menuBesideY(
    bounds: DOMRect | undefined,
    fingerY: number,
    height: number,
) {
    const fits = (y: number) => y >= 8 && y + height <= window.innerHeight - 8;
    const places = bounds
        ? [bounds.bottom + 8, bounds.top - 8 - height, fingerY + 24]
        : [fingerY + 24];
    return places.find(fits) ?? fingerY - 24 - height;
}

/** Surfaces opened from a meal (sheets, popups, menus, toasts). */
const MEAL_OVERLAYS =
    'dialog, [popover], [role="dialog"], [role="menu"], [role="listbox"], .action-toast';

/** A meal created in place at the end of the list, not yet saved. */
type NewMeal = {
    entry: JournalEntry;
    day: string;
    initialDraft: MealIngredient[];
};

/** "Meal N" over the name. */
function MealLabelText({
    number,
    name,
    placeholder = false,
    nameEditor,
    note,
    aside,
}: {
    number: number;
    name: string;
    /** Beside the name, centred on it: the meal's kcal on phones. */
    aside?: ReactNode;
    /** A new meal's name until saving names it. */
    placeholder?: boolean;
    /** Shown in the name's place while renaming. */
    nameEditor?: ReactNode;
    /** The meal's note and photos, previewed while it is closed. */
    note?: Note;
}) {
    const photos = note?.photoUrls?.length ?? 0;
    return (
        <>
            <small>Meal {number}</small>
            {nameEditor ?? (
                <span className="journal-meal-name-line">
                    <strong
                        className={
                            placeholder
                                ? 'journal-meal-name-placeholder'
                                : undefined
                        }
                    >
                        {name}
                    </strong>
                    {aside}
                </span>
            )}
            {(note?.note || photos > 0) && (
                <span className="journal-meal-note-preview">
                    {photos > 0 && <ActionSheetIcon symbol="photo" />}
                    <span>
                        {note?.note ||
                            (photos > 1 ? `${photos} photos` : '1 photo')}
                    </span>
                </span>
            )}
        </>
    );
}

export default function MyJournal({
    isActive = true,
    savedIngredients = [],
    onOpenMeal,
    onEditActionsChange,
    onSavedRecipesChange,
    store = accountJournal,
    initialDay,
    initialOpen,
    shareable = true,
}: {
    isActive?: boolean;
    savedIngredients?: UserIngredient[];
    /** Opens the meal as a recipe page. */
    onOpenMeal?: (entry: JournalEntry) => void;
    /**
     * Shows a meal edit's ✕ / ✓ in the app header (null when it ends).
     * Without it, they stay in the meal's own row.
     */
    onEditActionsChange?: (actions: HeaderEditActions | null) => void;
    /** A meal was saved to My Recipes from its menu. */
    onSavedRecipesChange?: () => void;
    /** Where meals are kept: the account's diary unless given (a shared
     *  day keeps its copy on the page). */
    store?: JournalStore;
    /** The day shown first (today unless given). */
    initialDay?: string;
    /** Meals open at first (a shared day opens them all). */
    initialOpen?: string[];
    /** Offers Share (not on a shared day, which is already a link). */
    shareable?: boolean;
}) {
    // On a shared day, a guest is asked to create an account to keep things.
    const accountGate = useAccountGate();
    const showCalorieBars = useCalorieBars();
    const [day, setDay] = useState(() => initialDay ?? localDateValue());
    const nextDay = addDays(day, 1);
    const [calendarOpen, setCalendarOpen] = useState(false);
    const wide = useMediaQuery(LISTING_QUERY);
    const [attempt, setAttempt] = useState(0);
    const [view, setView] = useState<DiaryView>('meals');
    const [expandedEntryIds, setExpandedEntryIds] = useState<string[]>(
        () => initialOpen ?? [],
    );
    // Meals whose ingredients are being edited show a calmer header.
    const dayOverviewRef = useRef<HTMLDivElement>(null);
    const [editingEntryIds, setEditingEntryIds] = useState<ReadonlySet<string>>(
        () => new Set(),
    );
    // The meal whose ✕ / ✓ are in the app header; another meal ending its
    // edit (e.g. saved on leave as this one starts) never clears them.
    const headerEditOwner = useRef<string | null>(null);
    const [editBarActions, setEditBarActions] =
        useState<HeaderEditActions | null>(null);
    const phone = useMediaQuery(PHONE_QUERY);
    const onEditActionsChangeRef = useRef(onEditActionsChange);
    useLayoutEffect(() => {
        onEditActionsChangeRef.current = onEditActionsChange;
    });
    const setHeaderEditActions = useCallback(
        (
            id: string,
            isNew: boolean,
            actions: {
                saving: boolean;
                onCancel: () => void;
                onSave: () => void;
            } | null,
        ) => {
            if (!actions) {
                if (headerEditOwner.current !== id) return;
                headerEditOwner.current = null;
                onEditActionsChangeRef.current?.(null);
                setEditBarActions(null);
                return;
            }
            headerEditOwner.current = id;
            const full = {
                ...actions,
                title: isNew ? 'New Meal' : 'Edit Meal',
                cancelLabel: 'Cancel ingredients changes',
                saveLabel: 'Save ingredients changes',
                savingLabel: 'Saving ingredients changes',
            };
            onEditActionsChangeRef.current?.(full);
            // Phones show them in the day's totals bar instead.
            setEditBarActions(full);
        },
        [],
    );
    // Moving to another tab hands the header back.
    useEffect(() => {
        if (isActive || !headerEditOwner.current) return;
        headerEditOwner.current = null;
        onEditActionsChangeRef.current?.(null);
        setEditBarActions(null);
    }, [isActive]);
    const setEntryEditing = useCallback((id: string, editing: boolean) => {
        setEditingEntryIds((current) => {
            if (current.has(id) === editing) return current;
            const next = new Set(current);
            if (editing) next.add(id);
            else next.delete(id);
            return next;
        });
    }, []);
    const [actionSlots, setActionSlots] = useState<
        Record<string, HTMLDivElement | null>
    >({});
    // Stable per-meal ref callbacks; a fresh callback each render would
    // detach and reattach the slot, updating state in a loop.
    const [actionSlotRefs] = useState(
        () => new Map<string, (node: HTMLDivElement | null) => void>(),
    );
    function actionSlotRef(id: string) {
        let ref = actionSlotRefs.get(id);
        if (!ref) {
            ref = (node) =>
                setActionSlots((current) =>
                    current[id] === node ? current : { ...current, [id]: node },
                );
            actionSlotRefs.set(id, ref);
        }
        return ref;
    }
    const [orderError, setOrderError] = useState('');
    const [addingMeal, setAddingMeal] = useState(false);
    const [mealAdded, setMealAdded] = useState(0);
    /** The meal menu's Save and Duplicate confirmations (or their errors). */
    const [menuToast, setMenuToast] = useState<{
        key: number;
        message: string;
        failed?: boolean;
        action?: ToastAction;
    } | null>(null);
    const menuToastKey = useRef(0);
    const showMenuToast = (
        message: string,
        failed = false,
        action?: ToastAction,
    ) => setMenuToast({ key: ++menuToastKey.current, message, failed, action });
    /** The meal whose Copy to… calendar is open. */
    const [copyingMeal, setCopyingMeal] = useState<JournalEntry | null>(null);
    const [newMeal, setNewMeal] = useState<NewMeal | null>(null);
    // A created meal keeps its new-meal row key, so the card (and its save
    // spinner and nutrition follow-up) stays mounted when it is replaced.
    const [rowKeys, setRowKeys] = useState<Record<string, string>>({});
    // Ingredients of meals being edited, by row key, for live day totals.
    const [liveDrafts, setLiveDrafts] = useState<
        Record<string, MealIngredient[]>
    >({});
    const setLiveDraft = useCallback(
        (key: string, draft: MealIngredient[] | null) =>
            setLiveDrafts((drafts) => {
                if (!draft) {
                    if (!(key in drafts)) return drafts;
                    const next = { ...drafts };
                    delete next[key];
                    return next;
                }
                return drafts[key] === draft
                    ? drafts
                    : { ...drafts, [key]: draft };
            }),
        [],
    );
    const rowKey = (id: string) => rowKeys[id] ?? id;
    // Meals saved in place of a row with no database record (a new meal's
    // key, or a meal deleted on another device), by that row's id.
    const replacements = useRef(new Map<string, Promise<JournalEntry>>());
    const discardToast = useUndoToast();
    const journalChangeSource = useRef(Symbol('my-journal'));
    const lastPointerType = useRef('mouse');
    // Where a long press on a meal's ingredients started (null on its row).
    const pressPoint = useRef<{ x: number; y: number } | null>(null);
    const mealListRef = useRef<HTMLOListElement>(null);
    const [result, setResult] = useState<{
        day: string;
        entries: JournalEntry[];
        error?: string;
    }>();
    // Swipe or right-click to remove. The meal hides at once and is only
    // deleted when the Undo toast expires, so Undo needs no re-insert.
    const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
    const [mealMenu, setMealMenu] = useState<{
        entry: JournalEntry;
        x: number;
        y: number;
        trigger: HTMLElement | null;
        /** Opened by a touch hold: drag reorders, so no Move Up/Down. */
        touch: boolean;
    } | null>(null);
    const closeMealMenu = useCallback(() => setMealMenu(null), []);
    // A food's own menu (right-click on it in an open meal).
    const [foodMenu, setFoodMenu] = useState<{
        entry: JournalEntry;
        index: number;
        x: number;
        y: number;
        trigger: HTMLElement | null;
    } | null>(null);
    const closeFoodMenu = () => setFoodMenu(null);
    // Bumped by the menu's Edit; the meal starts editing when it changes.
    const [editRequests, setEditRequests] = useState<Record<string, number>>(
        {},
    );
    // A food menu's Change Food, by meal: edit with that food's name open.
    const [changeFoodRequests, setChangeFoodRequests] = useState<
        Record<string, { index: number; n: number }>
    >({});
    const [removeError, setRemoveError] = useState('');
    // A meal's name changed while editing it (by row key): part of the edit,
    // so ✓ or leaving saves it with the ingredients and ✕ drops it.
    const [nameDrafts, setNameDrafts] = useState<Record<string, string>>({});
    const nameDraftsRef = useRef(nameDrafts);
    const setNameDraft = useCallback((key: string, name?: string) => {
        const next = { ...nameDraftsRef.current };
        if (name === undefined) delete next[key];
        else next[key] = name;
        nameDraftsRef.current = next;
        setNameDrafts(next);
    }, []);
    // The meal whose name field is open, and its name when it opened (Esc).
    const [renamingKey, setRenamingKey] = useState<string | null>(null);
    const renamingKeyRef = useRef(renamingKey);
    const renameOrigin = useRef('');
    const openRename = useCallback((key: string | null) => {
        renamingKeyRef.current = key;
        setRenamingKey(key);
    }, []);
    const {
        rowRef,
        exitRows,
        exitClass,
        exitStyle,
        hiddenIds,
        remove,
        finish: finishRemoval,
        undoToast,
    } = useUndoableDelete<HTMLLIElement>({
        isActive,
        onHidden: () => setOpenSwipeId(null),
        commit: async (ids) => {
            const removed = new Set<string>();
            await Promise.all(
                ids.map((id) =>
                    store.remove(id, journalChangeSource.current).then(
                        () => removed.add(id),
                        () =>
                            setRemoveError('Could not remove meal. Try again.'),
                    ),
                ),
            );
            setResult((previous) =>
                previous
                    ? {
                          ...previous,
                          entries: previous.entries.filter(
                              (entry) => !removed.has(entry.id),
                          ),
                      }
                    : previous,
            );
        },
    });
    const [refreshing, setRefreshing] = useState(false);
    const refreshingRef = useRef(false);
    const requestIdRef = useRef(0);
    const staleWhileHidden = useRef(false);
    const [refreshError, setRefreshError] = useState('');
    useEffect(
        () =>
            subscribeJournalChanges((source) => {
                if (source === journalChangeSource.current) return;
                if (isActive) setAttempt((value) => value + 1);
                else staleWhileHidden.current = true;
            }),
        [isActive],
    );
    useEffect(() => {
        if (isActive && staleWhileHidden.current) {
            staleWhileHidden.current = false;
            setAttempt((value) => value + 1);
        }
    }, [isActive]);
    useEffect(() => {
        if (!isActive) return;
        return () => {
            setCalendarOpen(false);
            setOpenSwipeId(null);
            setMealMenu(null);
        };
    }, [isActive]);
    useEffect(() => {
        let active = true;
        const requestId = ++requestIdRef.current;
        store
            .getEntries(day)
            .then((entries) => {
                if (active && requestId === requestIdRef.current) {
                    setResult({ day, entries });
                    setRefreshError('');
                }
            })
            .catch(() => {
                if (!active || requestId !== requestIdRef.current) return;
                if (refreshingRef.current)
                    setRefreshError('Could not refresh your diary.');
                else
                    setResult({
                        day,
                        entries: [],
                        error: 'Could not load your diary. Please try again.',
                    });
            })
            .finally(() => {
                if (active && requestId === requestIdRef.current) {
                    refreshingRef.current = false;
                    setRefreshing(false);
                }
            });
        return () => {
            active = false;
        };
    }, [day, attempt, store]);
    const current = result?.day === day ? result : undefined;
    const entries = (current?.entries ?? []).filter(
        (entry) => !hiddenIds.has(entry.id),
    );
    const shownNewMeal =
        current && !current.error && newMeal?.day === day ? newMeal : null;
    // The new meal is listed last but is not part of the day's totals or
    // order until it is saved.
    const listedMeals = shownNewMeal
        ? [...entries, shownNewMeal.entry]
        : entries;
    function openAddMeal() {
        setOpenSwipeId(null);
        // A guest has no recipes to choose from: straight to a new meal.
        if (accountGate) startNewMeal();
        else setAddingMeal(true);
    }
    // Long press lifts a meal; dropping it saves the new order straight away.
    const { liftedId, pressProps, projectedIndex, holdNow } =
        useLongPressReorder({
            listRef: mealListRef,
            // A lone meal still opens its menu on a long press.
            enabled: isActive && view === 'meals' && entries.length > 0,
            // A finger has held a meal: its menu opens at once, while the
            // finger is down, beside the lifted meal; moving closes it.
            onHold: (id) => {
                const entry = entries.find((item) => item.id === id);
                const item = mealListRef.current?.querySelector<HTMLElement>(
                    `[data-reorder-id="${CSS.escape(id)}"]`,
                );
                const row =
                    item?.querySelector<HTMLElement>('.journal-meal-row');
                if (!entry || !item || !row) return;
                const bounds = item.getBoundingClientRect();
                const touch = lastPointerType.current === 'touch';
                const height = mealMenuHeight(
                    mealMenuActions(entry, touch).length + 1,
                );
                const point = pressPoint.current ?? {
                    x: bounds.left + 16,
                    y: bounds.top + 16,
                };
                setOpenSwipeId(null);
                setMealMenu({
                    entry,
                    touch,
                    trigger:
                        row.querySelector<HTMLElement>(
                            '.journal-meal-toggle',
                        ) ?? row,
                    ...contextMenuPosition(
                        point.x,
                        menuBesideY(bounds, point.y, height),
                        height,
                    ),
                });
            },
            onHoldMove: () => setMealMenu(null),
            onLift: () => {
                // The saved order must list every meal, so settle any removal.
                finishRemoval();
                setOpenSwipeId(null);
                setMealMenu(null);
            },
            onReorder: (id, to) => {
                const ids = entries.map((entry) => entry.id);
                ids.splice(ids.indexOf(id), 1);
                ids.splice(to, 0, id);
                saveMealOrder(ids);
            },
        });
    // A mouse drags a food from an open meal to another, or to a new one.
    const moveToast = useUndoToast();
    /** Meals a food can go to: saved ones not being edited, not its own. */
    const canTakeFood = (target: string, source: IngredientDragSource) =>
        target === NEW_MEAL_DROP ||
        (target !== source.mealId &&
            entries.some((entry) => entry.id === target) &&
            !editingEntryIds.has(rowKey(target)));
    const foodDrag = useIngredientDrag({
        listRef: mealListRef,
        enabled:
            isActive && view === 'meals' && !liftedId && entries.length > 0,
        canDrop: canTakeFood,
        onDrop: (source, target, copy) =>
            void moveIngredient(source, target, copy),
        onReorder: reorderFood,
        onRemove: (source) => {
            const entry = mealOf(source);
            if (entry) void deleteFood(entry, source.index);
        },
        // A finger has held a food: its menu opens at once, beside the
        // lifted row; moving closes it.
        onHold: (source, point) => {
            const entry = mealOf(source);
            if (!entry) return;
            const row = foodRow(entry.id, source.index);
            openFoodMenu(entry, source.index, row, {
                x: point.x,
                y: menuBesideY(
                    row?.getBoundingClientRect(),
                    point.y,
                    mealMenuHeight(3),
                ),
            });
        },
        onHoldMove: closeFoodMenu,
    });
    const draggedFood = foodDrag.dragging
        ? mealOf(foodDrag.dragging)?.ingredients[foodDrag.dragging.index]
        : undefined;

    /** A meal's foods, with the dragged one while it is over the meal, so
     *  its kcal (and pictures) preview the drop. */
    const glanceOf = (entry: JournalEntry) =>
        draggedFood && foodDrag.over === entry.id
            ? [...entry.ingredients, draggedFood]
            : entry.ingredients;

    const refresh = () => {
        if (!current || current.error || refreshingRef.current || liftedId)
            return;
        refreshingRef.current = true;
        requestIdRef.current++;
        setRefreshing(true);
        setRefreshError('');
        setAttempt((value) => value + 1);
    };
    const { containerRef, pullDistance } = usePullToRefresh({
        enabled: isActive,
        disabled:
            !current ||
            Boolean(current.error) ||
            Boolean(liftedId) ||
            Boolean(foodDrag.dragging),
        refreshing,
        onRefresh: refresh,
    });
    const ingredients = entries.flatMap((entry) => entry.ingredients);
    // The day's totals follow a meal being edited, before it is saved.
    const liveIngredients = listedMeals.flatMap(
        (entry) => liveDrafts[rowKey(entry.id)] ?? entry.ingredients,
    );
    const dailyKnownIngredients = knownNutritionIngredients(liveIngredients);
    const dailyTotals = totalNutrition(dailyKnownIngredients);
    const dailyNutritionIncomplete = hasUnavailableNutrition(liveIngredients);
    const dailyNutritionPartial =
        dailyNutritionIncomplete && dailyKnownIngredients.length > 0;
    const dailyFiber = totalFiber(liveIngredients);
    // Food List: each food once, with the day's portions added up.
    const foods = combineFoods(ingredients);
    const foodCalorieScale = calorieScale(foods);
    const dailyFiberForSummary =
        liveIngredients.length === 0
            ? { ...dailyFiber, available: true, hasKnown: true }
            : dailyFiber;

    function selectDay(nextDay: string) {
        if (!nextDay || liftedId) return;
        refreshingRef.current = false;
        requestIdRef.current++;
        setRefreshing(false);
        setRefreshError('');
        setExpandedEntryIds([]);
        setOrderError('');
        setOpenSwipeId(null);
        // Unmounting the new meal saves it (or drops it if empty).
        setNewMeal(null);
        setDay(nextDay);
    }

    function toggleEntry(id: string) {
        setExpandedEntryIds((current) =>
            current.includes(id)
                ? current.filter((entryId) => entryId !== id)
                : [...current, id],
        );
    }

    /** Shows a saved meal in place of `replacesId`, or last if new. */
    function showEntry(
        saved: JournalEntry,
        day: string,
        replacesId = saved.id,
    ) {
        setResult((value) =>
            value?.day === day
                ? {
                      ...value,
                      entries: value.entries.some(
                          (item) => item.id === replacesId,
                      )
                          ? value.entries.map((item) =>
                                item.id === replacesId ? saved : item,
                            )
                          : [...value.entries, saved],
                  }
                : value,
        );
    }

    /**
     * Creates `input` as the meal shown in place of `replacesId`, keeping its
     * card (row key) so it stays mounted; later saves for that id go to it.
     */
    async function saveInPlace(
        replacesId: string,
        input: JournalEntryInput,
        day: string,
    ) {
        const request = store.save(input, journalChangeSource.current);
        replacements.current.set(replacesId, request);
        try {
            const saved = await request;
            setRowKeys((keys) => ({
                ...keys,
                [saved.id]: keys[replacesId] ?? replacesId,
            }));
            showEntry(saved, day, replacesId);
            setNewMeal((meal) => (meal?.entry.id === replacesId ? null : meal));
            return saved;
        } catch (error) {
            replacements.current.delete(replacesId);
            throw error;
        }
    }

    async function saveMealIngredients(
        entry: JournalEntry,
        ingredients: MealIngredient[],
    ): Promise<JournalEntry> {
        const replacement = replacements.current.get(entry.id);
        if (replacement)
            return saveMealIngredients(await replacement, ingredients);
        try {
            const saved = await store.updateIngredients(
                entry.id,
                ingredients,
                journalChangeSource.current,
            );
            showEntry(saved, day);
            return saved;
        } catch (error) {
            if (!(error instanceof MissingJournalEntryError)) throw error;
            // Deleted on another device while being edited here: keep the
            // edit by saving it as the same meal again, in the same card.
            if (replacements.current.has(entry.id))
                return saveMealIngredients(entry, ingredients);
            const { eatenAt, mealName, note, photoUrls } = entry;
            return saveInPlace(
                entry.id,
                { eatenAt, mealName, ingredients, note, photoUrls },
                day,
            );
        }
    }

    /**
     * Moves (or with `copy`, copies) one food to another meal, or to a new
     * meal made for it: shown at once, saved to the meal it goes to first
     * (so a failure never loses it), with an Undo toast. A meal whose last
     * food moves out goes too (Undo brings it back).
     */
    async function moveIngredient(
        source: IngredientDragSource,
        target: string,
        copy: boolean,
    ) {
        const mealDay = day;
        const from = entries.find((entry) => entry.id === source.mealId);
        const ingredient = from?.ingredients[source.index];
        const to = entries.find((entry) => entry.id === target);
        if (!from || !ingredient || (!to && target !== NEW_MEAL_DROP)) return;
        finishRemoval();
        moveToast.dismiss();
        const fromNext = from.ingredients.filter(
            (_, index) => index !== source.index,
        );
        const verb = copy ? 'Copied' : 'Moved';
        const emptied = !copy && fromNext.length === 0;
        let created: JournalEntry | undefined;
        try {
            // The emptied meal collapses away as a deleted one does.
            if (emptied)
                void exitRows([from.id], () => hideEntry(from.id, mealDay));
            // The food's row collapses out of its meal…
            else if (!copy)
                rowExit(foodRow(from.id, source.index), () =>
                    showEntry({ ...from, ingredients: fromNext }, mealDay),
                );
            if (to) {
                showEntry(
                    { ...to, ingredients: [...to.ingredients, ingredient] },
                    mealDay,
                );
                // …and opens up at the end of the one it went to (if open).
                afterRender(() =>
                    rowEnter(foodRow(to.id, to.ingredients.length), {
                        highlight: true,
                    }),
                );
                await saveMealIngredients(to, [...to.ingredients, ingredient]);
            } else {
                created = await store.save(
                    {
                        eatenAt: nextPlanTime(mealDay, current?.entries ?? []),
                        mealName: defaultMealName(mealDay, [ingredient]),
                        ingredients: [ingredient],
                    },
                    journalChangeSource.current,
                );
                showEntry(created, mealDay);
                const createdId = created.id;
                afterRender(() =>
                    rowEnter(mealCard(createdId), { highlight: true }),
                );
            }
            if (emptied)
                await store.remove(from.id, journalChangeSource.current);
            else if (!copy) await saveMealIngredients(from, fromNext);
        } catch {
            // Put both back as they were.
            showEntry(from, mealDay);
            if (to) {
                showEntry(to, mealDay);
                void saveMealIngredients(to, to.ingredients).catch(() => {});
            }
            if (created) void forgetMeal(created.id, mealDay);
            showMenuToast(
                `Could not move ${ingredient.name}. Try again.`,
                true,
            );
            return;
        }
        const made = created;
        moveToast.show(
            `${verb} ${ingredient.name} to ${to ? to.mealName : 'a new meal'}.`,
            () => {
                showEntry(from, mealDay);
                if (to) showEntry(to, mealDay);
                if (made) void forgetMeal(made.id, mealDay);
                const { eatenAt, mealName, ingredients, note, photoUrls } =
                    from;
                void Promise.all([
                    copy
                        ? undefined
                        : emptied
                          ? // Logged again in its card, as it was.
                            saveInPlace(
                                from.id,
                                {
                                    eatenAt,
                                    mealName,
                                    ingredients,
                                    note,
                                    photoUrls,
                                },
                                mealDay,
                            )
                          : saveMealIngredients(from, from.ingredients),
                    to ? saveMealIngredients(to, to.ingredients) : undefined,
                ]).catch(() =>
                    showMenuToast('Could not undo the move. Try again.', true),
                );
            },
        );
    }

    /**
     * Saves a meal's foods after its food menu changed them: shown at once,
     * put back if saving fails. A meal left with none is removed instead,
     * with the meal's own Undo.
     */
    async function changeFoods(
        entry: JournalEntry,
        ingredients: MealIngredient[],
        failure: string,
    ) {
        if (ingredients.length === 0) {
            removeMeal(entry);
            return false;
        }
        finishRemoval();
        const mealDay = day;
        showEntry({ ...entry, ingredients }, mealDay);
        try {
            await saveMealIngredients(entry, ingredients);
            return true;
        } catch {
            showEntry(entry, mealDay);
            showMenuToast(failure, true);
            return false;
        }
    }

    async function duplicateFood(entry: JournalEntry, index: number) {
        const food = entry.ingredients[index];
        if (!food) return;
        const next = [...entry.ingredients];
        next.splice(index + 1, 0, { ...food });
        const shown = changeFoods(
            entry,
            next,
            `Could not duplicate ${food.name}. Try again.`,
        );
        // The copy opens up below the original, then a soft wash fades,
        // as a duplicated recipe's.
        afterRender(() =>
            rowEnter(foodRow(entry.id, index + 1), { highlight: true }),
        );
        if (await shown) showMenuToast('Food duplicated.');
    }

    /** Puts a food at another place in its meal (dragged there). */
    function reorderFood(source: IngredientDragSource, to: number) {
        const entry = mealOf(source);
        const food = entry?.ingredients[source.index];
        if (!entry || !food) return;
        const next = entry.ingredients.filter((_, at) => at !== source.index);
        next.splice(to, 0, food);
        void changeFoods(
            entry,
            next,
            `Could not move ${food.name}. Try again.`,
        );
    }

    async function deleteFood(entry: JournalEntry, index: number) {
        const food = entry.ingredients[index];
        if (!food) return;
        moveToast.dismiss();
        const next = entry.ingredients.filter((_, at) => at !== index);
        const removeNow = async () => {
            if (
                await changeFoods(
                    entry,
                    next,
                    `Could not remove ${food.name}. Try again.`,
                )
            )
                moveToast.show(`${food.name} removed.`, () => {
                    showEntry(entry, day);
                    // The food opens back up where it was.
                    afterRender(() => rowEnter(foodRow(entry.id, index)));
                    saveMealIngredients(entry, entry.ingredients).catch(() =>
                        showMenuToast('Could not undo. Try again.', true),
                    );
                });
        };
        // The last food takes its meal with it, which collapses instead.
        if (next.length === 0) void removeNow();
        else rowExit(foodRow(entry.id, index), () => void removeNow());
    }

    /**
     * A food's own menu (Change Food, Duplicate, Delete), at `point` (a
     * right-click or a finger's hold) or under `trigger` (its ⋯).
     */
    function openFoodMenu(
        entry: JournalEntry,
        index: number,
        trigger: HTMLElement | null | undefined,
        point?: { x: number; y: number },
    ) {
        const bounds = trigger?.getBoundingClientRect();
        setOpenSwipeId(null);
        setMealMenu(null);
        setFoodMenu({
            entry,
            index,
            trigger: trigger ?? null,
            ...contextMenuPosition(
                // Under the ⋯, lined up with its right edge.
                point?.x ?? (bounds ? bounds.right - MENU_WIDTH : 0),
                point?.y ?? bounds?.bottom ?? 0,
                mealMenuHeight(3),
            ),
        });
    }

    /** The meal a dragged food comes from. */
    function mealOf(source: IngredientDragSource) {
        return entries.find((entry) => entry.id === source.mealId);
    }

    /** A food menu's Change Food: edit the meal with that food's name open. */
    function changeFood(entry: JournalEntry, index: number) {
        setChangeFoodRequests((requests) => ({
            ...requests,
            [entry.id]: { index, n: (requests[entry.id]?.n ?? 0) + 1 },
        }));
    }

    /** A meal's card in the list, by its id. */
    function mealCard(id: string) {
        return mealListRef.current?.querySelector<HTMLElement>(
            `[data-reorder-id="${CSS.escape(id)}"]`,
        );
    }

    /** One food's row in an open meal (outside editing). */
    function foodRow(mealId: string, index: number) {
        return mealCard(mealId)?.querySelector<HTMLElement>(
            `[data-ingredient-drag="${index}"]`,
        );
    }

    /** Takes a meal off the list shown (not from the diary). */
    function hideEntry(id: string, mealDay: string) {
        setResult((value) =>
            value?.day === mealDay
                ? {
                      ...value,
                      entries: value.entries.filter((item) => item.id !== id),
                  }
                : value,
        );
    }

    /** Removes a meal made by a move that was undone or failed. */
    async function forgetMeal(id: string, mealDay: string) {
        hideEntry(id, mealDay);
        await store.remove(id, journalChangeSource.current).catch(() => {});
    }

    /** A meal's note or photos: shown at once, put back if saving fails. */
    async function saveNote(entry: JournalEntry, change: Note) {
        const mealDay = day;
        showEntry(withNote(entry, change), mealDay);
        try {
            showEntry(
                await store.updateNote(
                    entry.id,
                    change,
                    journalChangeSource.current,
                ),
                mealDay,
            );
        } catch (error) {
            showEntry(entry, mealDay);
            throw error;
        }
    }

    /** "Create New Meal": an empty meal card, open for ingredients. */
    function startNewMeal() {
        setAddingMeal(false);
        setOpenSwipeId(null);
        discardToast.dismiss();
        const key = `new-meal-${Date.now()}`;
        setExpandedEntryIds((ids) => [...ids, key]);
        setNewMeal({
            day,
            initialDraft: [],
            entry: {
                id: key,
                eatenAt: nextPlanTime(day, current?.entries ?? []),
                mealName: 'New meal',
                ingredients: [],
            },
        });
        // Fades in rather than opening up: its field takes focus at once,
        // and a focused field must never move.
        afterRender(() =>
            rowFadeIn(
                document
                    .getElementById(`journal-meal-${key}`)
                    ?.closest<HTMLElement>('.journal-meal-card'),
            ),
        );
    }

    /**
     * The first save creates the meal, named as typed or from its day and
     * first ingredient; later saves (nutrition filled in afterwards) update it.
     */
    function saveNewMeal(
        meal: NewMeal,
        ingredients: MealIngredient[],
        name?: string,
    ) {
        const { id, eatenAt } = meal.entry;
        if (replacements.current.has(id))
            return saveMealIngredients(meal.entry, ingredients);
        const mealName = name ?? defaultMealName(meal.day, ingredients);
        return saveInPlace(id, { eatenAt, mealName, ingredients }, meal.day);
    }

    function discardNewMeal(meal: NewMeal, draft: MealIngredient[]) {
        setNewMeal(null);
        if (!draft.length) return;
        discardToast.show('Meal discarded.', () =>
            setNewMeal({ ...meal, initialDraft: draft }),
        );
    }

    function removeMeal(entry: JournalEntry) {
        setMealMenu(null);
        setRemoveError('');
        remove([entry.id], 'Meal removed.');
    }

    /** Shows the new order at once and saves it in the background. */
    function saveMealOrder(orderedIds: string[]) {
        const previous = current?.entries;
        if (!previous) return;
        const byId = new Map(previous.map((entry) => [entry.id, entry]));
        const reordered = [
            ...orderedIds.flatMap((id) => byId.get(id) ?? []),
            ...previous.filter((entry) => !orderedIds.includes(entry.id)),
        ].map((entry, index) => ({ ...entry, planPosition: index + 1 }));
        const showOrder = (next: JournalEntry[]) =>
            setResult((value) =>
                value?.day === day ? { ...value, entries: next } : value,
            );
        showOrder(reordered);
        setOrderError('');
        store.reorder(day, orderedIds).catch(() => {
            showOrder(previous);
            setOrderError('Could not save meal order. Try again.');
        });
    }

    /** Copies a saved recipe into this day's plan as its last meal. */
    async function addRecipeToPlan(recipe: Recipe, eaten: number) {
        const saved = await store.save(
            {
                eatenAt: nextPlanTime(day, current?.entries ?? []),
                mealName: recipe.recipeName,
                // Only the servings eaten, e.g. 2 of 6 bread rolls.
                ingredients: servingPortion(
                    recipe.ingredients,
                    eaten,
                    recipeServings(recipe.servings),
                ),
            },
            journalChangeSource.current,
        );
        setResult((value) =>
            value?.day === day
                ? { ...value, entries: [...value.entries, saved] }
                : value,
        );
        setAddingMeal(false);
        setMealAdded((count) => count + 1);
        afterRender(() => rowEnter(mealCard(saved.id), { highlight: true }));
    }

    /** The menu's Edit: open the meal and start editing its ingredients. */
    function editMeal(entry: JournalEntry) {
        const key = rowKey(entry.id);
        setExpandedEntryIds((ids) => (ids.includes(key) ? ids : [...ids, key]));
        setEditRequests((requests) => ({
            ...requests,
            [entry.id]: (requests[entry.id] ?? 0) + 1,
        }));
    }

    /** Opens the name field of a meal being edited. */
    function startRename(key: string, name: string) {
        renameOrigin.current = name;
        setNameDraft(key, name);
        openRename(key);
    }

    /** Closes the name field; an emptied name goes back to what it was. */
    function closeRename(restore = false) {
        const key = renamingKeyRef.current;
        if (!key) return;
        openRename(null);
        const name = nameDraftsRef.current[key] ?? '';
        if (!restore && name.trim()) return;
        // A new meal's untouched name is no name: it keeps its placeholder.
        setNameDraft(key, renameOrigin.current || undefined);
    }

    /** The edited name to save with the ingredients, if it changed. */
    function editedName(key: string, current: string) {
        const name = nameDraftsRef.current[key]?.trim();
        return name && name !== current ? name : undefined;
    }

    /** Ends a meal's edit: its name draft goes with it. */
    function endNameEdit(key: string) {
        if (renamingKeyRef.current === key) openRename(null);
        if (key in nameDraftsRef.current) setNameDraft(key);
    }

    async function saveMeal(
        entry: JournalEntry,
        key: string,
        ingredients: MealIngredient[],
    ) {
        const name = editedName(key, entry.mealName);
        const saved = await saveMealIngredients(entry, ingredients);
        if (!name || name === saved.mealName) return saved;
        const renamed = await store.updateName(
            saved.id,
            name,
            journalChangeSource.current,
        );
        showEntry(renamed, day);
        return renamed;
    }

    /**
     * Right-click (or the menu key) on a meal opens its menu where clicked.
     * A touch long press lifts the meal and shows the menu when let go
     * (onHold); Android's own long press can arrive first, so it lifts now.
     */
    function openMealContextMenu(
        event: ReactMouseEvent<HTMLElement>,
        entry: JournalEntry,
        editingMeal: boolean,
    ) {
        event.preventDefault();
        if (lastPointerType.current === 'touch') {
            if (!editingMeal) holdNow();
            return;
        }
        pressProps(entry.id).onPointerUp();
        if (liftedId) return;
        const card =
            event.currentTarget.closest<HTMLElement>('.journal-meal-card');
        const trigger =
            card?.querySelector<HTMLElement>('.journal-meal-toggle') ??
            event.currentTarget;
        const bounds = event.currentTarget.getBoundingClientRect();
        setOpenSwipeId(null);
        setMealMenu({
            entry,
            touch: false,
            trigger,
            ...contextMenuPosition(
                event.clientX || bounds.left + 16,
                event.clientY || bounds.bottom,
                mealMenuHeight(mealMenuActions(entry, false).length + 1),
            ),
        });
    }

    /**
     * The long press and right-click of a meal's ingredients area. Sheets and
     * popups opened from it are rendered elsewhere but their events still
     * bubble here through React, so those are left alone.
     */
    function contentPressProps(
        entry: JournalEntry,
        press: ReturnType<typeof pressProps>,
    ) {
        const fromMeal = (event: ReactMouseEvent<HTMLElement>) =>
            event.target instanceof Element &&
            event.currentTarget.contains(event.target) &&
            !event.target.closest(MEAL_OVERLAYS);
        return {
            ...press,
            onPointerDown(event: ReactPointerEvent<HTMLElement>) {
                if (!fromMeal(event)) return;
                lastPointerType.current = event.pointerType;
                pressPoint.current = { x: event.clientX, y: event.clientY };
                // A mouse drags from the meal's row only, leaving the
                // ingredients to select text and edit; a finger on a food
                // holds that food (`useIngredientDrag`), not the meal.
                if (
                    event.pointerType !== 'mouse' &&
                    !(event.target as Element).closest('[data-ingredient-drag]')
                )
                    press.onPointerDown(event);
            },
            onContextMenu(event: ReactMouseEvent<HTMLElement>) {
                if (!fromMeal(event)) return;
                // A food right-clicked with a mouse gets its own menu (the
                // row's tint says it is the food's); a touch hold keeps
                // the meal's, as it lifts the whole meal.
                const food = (event.target as Element).closest<HTMLElement>(
                    '[data-ingredient-drag]',
                );
                if (food) {
                    event.preventDefault();
                    // A finger: Android's own long press lifts the held
                    // food now; its menu opens when let go.
                    if (lastPointerType.current !== 'mouse') {
                        foodDrag.holdNow();
                        return;
                    }
                    const bounds = food.getBoundingClientRect();
                    openFoodMenu(
                        entry,
                        Number(food.dataset.ingredientDrag),
                        food,
                        {
                            x: event.clientX || bounds.left + 16,
                            y: event.clientY || bounds.bottom,
                        },
                    );
                    return;
                }
                openMealContextMenu(event, entry, false);
            },
        };
    }

    /**
     * The meal's menu: View Details (its meal page) and Edit, then Move Up /
     * Down for mouse and keyboard only; on touch, hold and drag reorders.
     * Delete follows on its own.
     */
    function mealMenuActions(entry: JournalEntry, touch: boolean) {
        return [
            ...(onOpenMeal
                ? [
                      {
                          label: 'View Details',
                          icon: (
                              // The Recipes tab's book, as the meal page
                              // shares Recipe Detail's layout.
                              <path d="M12 5c-2.5-1.8-5.7-2-9-1v16c3.3-1 6.5-.8 9 1 2.5-1.8 5.7-2 9-1V4c-3.3-1-6.5-.8-9 1Zm0 0v16" />
                          ),
                          onSelect: () => onOpenMeal(entry),
                      },
                  ]
                : []),
            {
                label: 'Edit',
                icon: (
                    <>
                        <path d="M4 20h4l11-11a2.1 2.1 0 0 0-4-4L4 16v4Z" />
                        <path d="m13.7 6.3 4 4" />
                    </>
                ),
                onSelect: () => editMeal(entry),
            },
            {
                label: 'Copy to…',
                icon: (
                    <>
                        <rect x="3" y="5" width="18" height="16" rx="2" />
                        <path d="M7 3v4m10-4v4M3 10h18" />
                    </>
                ),
                onSelect: () => setCopyingMeal(entry),
            },
            {
                label: 'Save to My Recipes',
                icon: <StarIconPath />,
                onSelect: () => void saveMealAsRecipe(entry),
            },
            ...(touch ? [] : mealMoveActions(entry.id)),
        ];
    }

    /**
     * Logs the meal again on this day, right after the original, with the
     * same name and portions (eaten twice, or a second helping).
     */
    async function duplicateMeal(entry: JournalEntry) {
        setMealMenu(null);
        finishRemoval();
        const mealDay = day;
        let copy: JournalEntry;
        try {
            copy = await store.save(
                {
                    eatenAt: nextPlanTime(mealDay, current?.entries ?? []),
                    mealName: entry.mealName,
                    ingredients: entry.ingredients,
                },
                journalChangeSource.current,
            );
        } catch {
            showMenuToast('Could not duplicate this meal. Try again.', true);
            return;
        }
        const orderedIds = (current?.entries ?? [])
            .map((item) => item.id)
            .filter((id) => id !== copy.id);
        const at = orderedIds.indexOf(entry.id);
        orderedIds.splice(at < 0 ? orderedIds.length : at + 1, 0, copy.id);
        setResult((value) => {
            if (value?.day !== mealDay) return value;
            const byId = new Map(
                [...value.entries, copy].map((item) => [item.id, item]),
            );
            const entries = [
                ...orderedIds.flatMap((id) => byId.get(id) ?? []),
                ...value.entries.filter(
                    (item) => !orderedIds.includes(item.id),
                ),
            ];
            return {
                ...value,
                entries: entries.map((item, index) => ({
                    ...item,
                    planPosition: index + 1,
                })),
            };
        });
        showMenuToast('Meal duplicated.');
        afterRender(() => rowEnter(mealCard(copy.id), { highlight: true }));
        // A new meal is listed last; put the copy under its original.
        if (orderedIds.at(-1) !== copy.id)
            store
                .reorder(mealDay, orderedIds)
                .catch(() =>
                    setOrderError('Could not save meal order. Try again.'),
                );
    }

    /**
     * Logs the meal again on another day, last on that day, with the same
     * name and portions (a meal liked enough to have again); on its own
     * day, right after it.
     */
    async function copyMealTo(entry: JournalEntry, target: string) {
        if (target === day) {
            void duplicateMeal(entry);
            return;
        }
        const name = relativeDay(target);
        try {
            const planned = await store.getEntries(target);
            await store.save(
                {
                    eatenAt: nextPlanTime(target, planned),
                    mealName: entry.mealName,
                    ingredients: entry.ingredients,
                },
                journalChangeSource.current,
            );
        } catch {
            showMenuToast('Could not copy this meal. Try again.', true);
            return;
        }
        showMenuToast(`Copied to ${name}.`, false, {
            label: 'View',
            onClick: () => selectDay(target),
        });
    }

    /** Copies the meal into My Recipes (no link back, like the ★). */
    async function saveMealAsRecipe(entry: JournalEntry) {
        setMealMenu(null);
        const recipe = {
            recipeName: entry.mealName,
            ingredients: entry.ingredients,
            instructions: [],
        };
        if (accountGate?.({ kind: 'recipe', recipe })) return;
        // Confirmed on tap; taken back if the save fails.
        showMenuToast('Saved to My Recipes.');
        try {
            await saveRecipe(recipe);
            onSavedRecipesChange?.();
        } catch {
            showMenuToast('Could not save to My Recipes. Try again.', true);
        }
    }

    function mealMoveActions(id: string) {
        const index = entries.findIndex((entry) => entry.id === id);
        return [
            index > 0 && {
                label: 'Move Up',
                icon: <path d="M12 19V5m-6 6 6-6 6 6" />,
                onSelect: () => moveMeal(id, -1),
            },
            index >= 0 &&
                index < entries.length - 1 && {
                    label: 'Move Down',
                    icon: <path d="M12 5v14m-6-6 6 6 6-6" />,
                    onSelect: () => moveMeal(id, 1),
                },
        ].filter((action) => action !== false);
    }

    function moveMeal(id: string, offset: number) {
        const ids = entries.map((entry) => entry.id);
        const index = ids.indexOf(id);
        const destination = index + offset;
        if (index < 0 || destination < 0 || destination >= ids.length) return;
        finishRemoval();
        [ids[index], ids[destination]] = [ids[destination], ids[index]];
        saveMealOrder(ids);
    }

    const dayOverview = (
        <NutritionOverview
            ariaLabel="Daily nutrition summary"
            className={`journal-day-summary-overview${wide ? ' nutrition-overview-booking' : ''}`}
            nutrition={dailyTotals}
            fiber={dailyFiberForSummary}
            percentages={macroPercentages(dailyKnownIngredients)}
            incomplete={dailyNutritionIncomplete}
            partial={dailyNutritionPartial}
            empty={liveIngredients.length === 0}
        />
    );
    const addMealDisabled =
        !current ||
        Boolean(current.error) ||
        Boolean(shownNewMeal) ||
        Boolean(liftedId);

    return (
        <section
            ref={containerRef}
            className={`my-journal saved-collection${wide ? ' my-journal-wide' : ''}${isActive ? ' pull-refresh-active' : ''}${showCalorieBars ? '' : ' hide-calorie-bars'}`}
            aria-labelledby="my-journal-heading"
            hidden={!isActive}
            inert={!isActive}
        >
            {/* Phones: the day's totals as a sticky header once the
                overview has scrolled away, and the one header (with ✕ / ✓)
                while a meal is edited. */}
            {phone && isActive && (
                <DayTotalsBar
                    totals={dailyTotals}
                    fibre={
                        dailyFiber.hasKnown || liveIngredients.length === 0
                            ? dailyFiber.grams
                            : undefined
                    }
                    overviewRef={dayOverviewRef}
                    editActions={onEditActionsChange ? editBarActions : null}
                />
            )}
            <PullRefreshIndicator
                distance={pullDistance}
                refreshing={refreshing}
                label="Refreshing My Diary"
            />
            <header className="saved-collection-intro">
                <div className="saved-collection-title journal-title-row">
                    <h1 id="my-journal-heading">My Diary</h1>
                    {/* Like Calendar and Reminders, adding lives in the title
                        bar: always in the same place, never hidden while a
                        meal is edited, and away from the meals. Tapping it
                        mid-edit saves that edit first (save on leave). */}
                    <div className="journal-title-actions">
                        {/* A link to this day anyone can open, no account
                        needed: what was eaten, as it is now. */}
                        {shareable && (
                            <ShareButton
                                target={{ day }}
                                title={`My Diary, ${displayDay(day)}`}
                                label="Share this day"
                                text={wide ? 'Share' : undefined}
                                disabled={
                                    !current ||
                                    Boolean(current.error) ||
                                    entries.length === 0 ||
                                    Boolean(liftedId)
                                }
                            />
                        )}
                        <button
                            type="button"
                            className="journal-add-meal-button"
                            aria-label="Add meal"
                            title="Add meal"
                            disabled={addMealDisabled}
                            onClick={openAddMeal}
                        >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M12 4.5v15M4.5 12h15" />
                            </svg>
                        </button>
                    </div>
                </div>
                {wide ? (
                    <WeekStrip
                        day={day}
                        disabled={Boolean(liftedId)}
                        calendarOpen={calendarOpen}
                        onSelect={selectDay}
                        onOpenCalendar={() => setCalendarOpen(true)}
                    />
                ) : (
                    <DayStepper
                        day={day}
                        disabled={Boolean(liftedId)}
                        calendarOpen={calendarOpen}
                        onSelect={selectDay}
                        onOpenCalendar={() => setCalendarOpen(true)}
                    />
                )}
            </header>
            {isActive && calendarOpen && (
                <PlanCalendar
                    selectedDay={day}
                    onClose={() => setCalendarOpen(false)}
                    onSelect={(selectedDay) => {
                        selectDay(selectedDay);
                        setCalendarOpen(false);
                    }}
                />
            )}
            {isActive && copyingMeal && (
                <PlanCalendar
                    title={`Copy ${copyingMeal.mealName} to`}
                    selectedDay={day}
                    quickDay={{
                        label: relativeDay(nextDay),
                        day: nextDay,
                    }}
                    onClose={() => setCopyingMeal(null)}
                    onSelect={(target) => {
                        const meal = copyingMeal;
                        setCopyingMeal(null);
                        void copyMealTo(meal, target);
                    }}
                />
            )}
            {refreshError && (
                <div className="saved-collection-refresh-error" role="alert">
                    <span>{refreshError}</span>
                    <button type="button" onClick={refresh}>
                        Try again
                    </button>
                </div>
            )}
            {!current ? (
                <div className="journal-loading" role="status">
                    <LoadingSpinner />
                    Loading your diary…
                </div>
            ) : current.error ? (
                <div className="journal-error" role="alert">
                    <p>{current.error}</p>
                    <button
                        type="button"
                        onClick={() => {
                            setResult(undefined);
                            setAttempt((value) => value + 1);
                        }}
                    >
                        Try again
                    </button>
                </div>
            ) : (
                <>
                    {wide ? (
                        // As Airbnb's booking card: the day's totals held
                        // beside the meals, ending in its one action.
                        <aside
                            className="journal-day-card"
                            aria-label="This day"
                        >
                            <h2>
                                {day === localDateValue()
                                    ? 'Today'
                                    : dateOfDay(day).toLocaleDateString(
                                          'en-AU',
                                          {
                                              weekday: 'long',
                                              day: 'numeric',
                                              month: 'long',
                                          },
                                      )}
                            </h2>
                            {dayOverview}
                            <button
                                type="button"
                                className="journal-day-card-add"
                                disabled={addMealDisabled}
                                onClick={openAddMeal}
                            >
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M12 4.5v15M4.5 12h15" />
                                </svg>
                                Add meal
                            </button>
                            {/* As Airbnb's "You won't be charged yet". */}
                            <p className="journal-day-card-caption">
                                {entries.length
                                    ? `${entries.length} ${entries.length === 1 ? 'meal' : 'meals'} · ${ingredients.length} ${ingredients.length === 1 ? 'food' : 'foods'}`
                                    : 'Nothing logged yet'}
                            </p>
                        </aside>
                    ) : (
                        <div ref={dayOverviewRef}>{dayOverview}</div>
                    )}
                    <DiaryViewTabs
                        view={view}
                        onChange={setView}
                        idPrefix="journal"
                    />
                    <div
                        id="journal-meals-panel"
                        role="tabpanel"
                        aria-labelledby="journal-meals-tab"
                        hidden={view !== 'meals'}
                    >
                        {(orderError || removeError) && (
                            <p className="journal-order-error" role="alert">
                                {orderError || removeError}
                            </p>
                        )}
                        {listedMeals.length ? (
                            <ol
                                ref={mealListRef}
                                className={`journal-meals${liftedId ? ' journal-meals-dragging' : ''}`}
                            >
                                {listedMeals.map((entry, index) => {
                                    const isNew = entry === shownNewMeal?.entry;
                                    const key = rowKey(entry.id);
                                    const expanded =
                                        expandedEntryIds.includes(key);
                                    // A new meal opens in edit mode; no frame shows the
                                    // usual header before its editor reports in.
                                    const editingMeal =
                                        isNew || editingEntryIds.has(key);
                                    const mealNumber =
                                        projectedIndex(index) + 1;
                                    const press = pressProps(entry.id);
                                    const renamingMeal = renamingKey === key;
                                    const shownName =
                                        editingMeal && key in nameDrafts
                                            ? nameDrafts[key]
                                            : entry.mealName;
                                    return (
                                        <li
                                            className={`journal-meal-card${liftedId === entry.id ? ' journal-meal-dragging' : ''}${exitClass(entry.id)}`}
                                            ref={
                                                isNew
                                                    ? undefined
                                                    : rowRef(entry.id)
                                            }
                                            data-expanded={expanded}
                                            data-menu-open={
                                                mealMenu?.entry.id ===
                                                    entry.id || undefined
                                            }
                                            data-reorder-id={
                                                isNew ? undefined : entry.id
                                            }
                                            // Takes a food dragged from
                                            // another meal.
                                            data-drop-meal={
                                                isNew || editingMeal
                                                    ? undefined
                                                    : entry.id
                                            }
                                            data-drop-target={
                                                foodDrag.over === entry.id ||
                                                undefined
                                            }
                                            style={exitStyle(entry.id)}
                                            key={key}
                                        >
                                            <SwipeableCollectionRow
                                                name={entry.mealName}
                                                // Not while a meal or a food
                                                // is held: a sideways wobble
                                                // would slide the card.
                                                enabled={
                                                    !liftedId &&
                                                    !draggedFood &&
                                                    !isNew
                                                }
                                                open={openSwipeId === entry.id}
                                                onOpen={() =>
                                                    setOpenSwipeId(entry.id)
                                                }
                                                onClose={() =>
                                                    setOpenSwipeId((id) =>
                                                        id === entry.id
                                                            ? null
                                                            : id,
                                                    )
                                                }
                                                onDelete={() =>
                                                    removeMeal(entry)
                                                }
                                            >
                                                {/* Long press, right-click and Alt+Arrow work anywhere on
                                                    the row. A collapsed meal expands from anywhere; once
                                                    expanded, the name (with its chevron) opens the meal
                                                    page and the trailing chevron collapses it. */}
                                                <div
                                                    className={`journal-meal-row${editingMeal ? ' journal-meal-row-editing' : ''}`}
                                                    // Editing pauses reordering, so a long press
                                                    // near ✕ / ✓ never lifts the meal.
                                                    {...(editingMeal
                                                        ? {}
                                                        : press)}
                                                    onPointerDown={(event) => {
                                                        lastPointerType.current =
                                                            event.pointerType;
                                                        pressPoint.current =
                                                            null;
                                                        if (!editingMeal)
                                                            press.onPointerDown(
                                                                event,
                                                            );
                                                    }}
                                                    onKeyDown={(event) => {
                                                        if (!event.altKey)
                                                            return;
                                                        const offset =
                                                            event.key ===
                                                            'ArrowUp'
                                                                ? -1
                                                                : event.key ===
                                                                    'ArrowDown'
                                                                  ? 1
                                                                  : 0;
                                                        if (!offset) return;
                                                        event.preventDefault();
                                                        moveMeal(
                                                            entry.id,
                                                            offset,
                                                        );
                                                    }}
                                                    onContextMenu={(event) => {
                                                        // Leave the open edit actions their own menu.
                                                        if (
                                                            isNew ||
                                                            (
                                                                event.target as HTMLElement
                                                            ).closest(
                                                                '.journal-meal-ingredient-actions',
                                                            )
                                                        )
                                                            return;
                                                        openMealContextMenu(
                                                            event,
                                                            entry,
                                                            editingMeal,
                                                        );
                                                    }}
                                                >
                                                    {/* No collapse while editing: leaving saves,
                                                        and ✓ takes this column. */}
                                                    {!editingMeal && (
                                                        <button
                                                            type="button"
                                                            className="journal-meal-toggle"
                                                            aria-label={`Meal ${mealNumber}, ${entry.mealName}`}
                                                            aria-expanded={
                                                                expanded
                                                            }
                                                            aria-controls={`journal-meal-${entry.id}`}
                                                            aria-keyshortcuts={
                                                                entries.length >
                                                                1
                                                                    ? 'Alt+ArrowUp Alt+ArrowDown'
                                                                    : undefined
                                                            }
                                                            title={
                                                                entries.length >
                                                                1
                                                                    ? 'Drag to reorder'
                                                                    : undefined
                                                            }
                                                            onClick={() =>
                                                                toggleEntry(key)
                                                            }
                                                        >
                                                            {wide && (
                                                                <MealGlance
                                                                    ingredients={glanceOf(
                                                                        entry,
                                                                    )}
                                                                />
                                                            )}
                                                            <svg
                                                                className="journal-meal-chevron"
                                                                viewBox="0 0 24 24"
                                                                fill="none"
                                                                aria-hidden="true"
                                                            >
                                                                <path d="m6 9 6 6 6-6" />
                                                            </svg>
                                                        </button>
                                                    )}
                                                    {/* The meal page opens from the meal's
                                                        menu (View Details), so the whole row
                                                        just opens and closes the meal. */}
                                                    {/* While editing, the name is part of the edit:
                                                        tapping it renames the meal. */}
                                                    <span
                                                        className={`journal-meal-label${editingMeal ? ' journal-meal-label-editing' : ''}`}
                                                        aria-hidden={
                                                            !editingMeal
                                                        }
                                                        data-part-of-edit={
                                                            editingMeal ||
                                                            undefined
                                                        }
                                                    >
                                                        <MealLabelText
                                                            number={mealNumber}
                                                            name={shownName}
                                                            aside={
                                                                !wide &&
                                                                !editingMeal && (
                                                                    <MealGlance
                                                                        ingredients={glanceOf(
                                                                            entry,
                                                                        )}
                                                                    />
                                                                )
                                                            }
                                                            note={
                                                                editingMeal
                                                                    ? undefined
                                                                    : entry
                                                            }
                                                            placeholder={
                                                                isNew &&
                                                                !(
                                                                    key in
                                                                    nameDrafts
                                                                )
                                                            }
                                                            nameEditor={
                                                                renamingMeal ? (
                                                                    <MealNameField
                                                                        value={
                                                                            shownName
                                                                        }
                                                                        placeholder={
                                                                            isNew
                                                                                ? entry.mealName
                                                                                : 'Meal name'
                                                                        }
                                                                        onChange={(
                                                                            name,
                                                                        ) =>
                                                                            setNameDraft(
                                                                                key,
                                                                                name,
                                                                            )
                                                                        }
                                                                        onSave={() =>
                                                                            closeRename()
                                                                        }
                                                                        onCancel={() =>
                                                                            closeRename(
                                                                                true,
                                                                            )
                                                                        }
                                                                    />
                                                                ) : editingMeal ? (
                                                                    <button
                                                                        type="button"
                                                                        className="journal-meal-name-button"
                                                                        aria-label={`Rename ${shownName}`}
                                                                        onClick={() =>
                                                                            startRename(
                                                                                key,
                                                                                isNew &&
                                                                                    !(
                                                                                        key in
                                                                                        nameDrafts
                                                                                    )
                                                                                    ? ''
                                                                                    : shownName,
                                                                            )
                                                                        }
                                                                    >
                                                                        {
                                                                            shownName
                                                                        }
                                                                    </button>
                                                                ) : undefined
                                                            }
                                                        />
                                                    </span>
                                                    <div
                                                        className="journal-meal-ingredient-actions"
                                                        ref={actionSlotRef(key)}
                                                    />
                                                </div>
                                            </SwipeableCollectionRow>
                                            <div
                                                className="journal-meal-expand"
                                                id={`journal-meal-${entry.id}`}
                                                data-open={expanded}
                                                aria-hidden={!expanded}
                                                inert={!expanded}
                                            >
                                                {/* Long press and right-click work on the
                                                    ingredients too, outside editing. */}
                                                <div className="journal-meal-expand-inner">
                                                    <div
                                                        className={
                                                            editingMeal
                                                                ? undefined
                                                                : 'journal-meal-expand-pressable'
                                                        }
                                                        {...(editingMeal
                                                            ? {}
                                                            : contentPressProps(
                                                                  entry,
                                                                  press,
                                                              ))}
                                                    >
                                                        <JournalMealIngredients
                                                            entry={entry}
                                                            expanded={expanded}
                                                            draggable={!isNew}
                                                            onFoodMenu={
                                                                isNew
                                                                    ? undefined
                                                                    : (
                                                                          index,
                                                                          trigger,
                                                                      ) =>
                                                                          openFoodMenu(
                                                                              entry,
                                                                              index,
                                                                              trigger,
                                                                          )
                                                            }
                                                            onDraftChange={(
                                                                draft,
                                                            ) =>
                                                                setLiveDraft(
                                                                    key,
                                                                    draft,
                                                                )
                                                            }
                                                            actionsContainer={
                                                                actionSlots[key]
                                                            }
                                                            disabled={Boolean(
                                                                liftedId,
                                                            )}
                                                            savedIngredients={
                                                                savedIngredients
                                                            }
                                                            onEditingChange={(
                                                                editing,
                                                            ) => {
                                                                setEntryEditing(
                                                                    key,
                                                                    editing,
                                                                );
                                                                if (!editing)
                                                                    endNameEdit(
                                                                        key,
                                                                    );
                                                            }}
                                                            nameChanged={
                                                                Boolean(
                                                                    nameDrafts[
                                                                        key
                                                                    ]?.trim(),
                                                                ) &&
                                                                nameDrafts[
                                                                    key
                                                                ].trim() !==
                                                                    entry.mealName
                                                            }
                                                            onDiscardName={() => {
                                                                const name =
                                                                    nameDrafts[
                                                                        key
                                                                    ];
                                                                return () => {
                                                                    if (
                                                                        name !==
                                                                        undefined
                                                                    )
                                                                        setNameDraft(
                                                                            key,
                                                                            name,
                                                                        );
                                                                };
                                                            }}
                                                            editRequest={
                                                                editRequests[
                                                                    entry.id
                                                                ]
                                                            }
                                                            changeFoodRequest={
                                                                changeFoodRequests[
                                                                    entry.id
                                                                ]
                                                            }
                                                            onHeaderActions={
                                                                onEditActionsChange
                                                                    ? (
                                                                          actions,
                                                                      ) =>
                                                                          setHeaderEditActions(
                                                                              key,
                                                                              isNew,
                                                                              actions,
                                                                          )
                                                                    : undefined
                                                            }
                                                            isNew={isNew}
                                                            initialDraft={
                                                                isNew
                                                                    ? shownNewMeal?.initialDraft
                                                                    : undefined
                                                            }
                                                            onDiscardNew={(
                                                                draft,
                                                            ) =>
                                                                shownNewMeal &&
                                                                discardNewMeal(
                                                                    shownNewMeal,
                                                                    draft,
                                                                )
                                                            }
                                                            onSave={(next) =>
                                                                isNew &&
                                                                shownNewMeal
                                                                    ? saveNewMeal(
                                                                          shownNewMeal,
                                                                          next,
                                                                          editedName(
                                                                              key,
                                                                              '',
                                                                          ),
                                                                      )
                                                                    : saveMeal(
                                                                          entry,
                                                                          key,
                                                                          next,
                                                                      )
                                                            }
                                                        />
                                                    </div>
                                                    {/* How it went, to look back on;
                                                    out of the way while editing
                                                    what was eaten. */}
                                                    {!editingMeal && (
                                                        <MealNote
                                                            entry={entry}
                                                            disabled={Boolean(
                                                                liftedId,
                                                            )}
                                                            onChange={(note) =>
                                                                saveNote(
                                                                    entry,
                                                                    note,
                                                                )
                                                            }
                                                        />
                                                    )}
                                                </div>
                                            </div>
                                        </li>
                                    );
                                })}
                                {/* While a food is dragged: drop it here
                                    to make it a meal of its own. */}
                                {foodDrag.dragging && (
                                    <li
                                        className="journal-new-meal-drop"
                                        data-drop-meal={NEW_MEAL_DROP}
                                        data-drop-target={
                                            foodDrag.over === NEW_MEAL_DROP ||
                                            undefined
                                        }
                                        aria-hidden="true"
                                    >
                                        <svg viewBox="0 0 24 24">
                                            <path d="M12 5v14M5 12h14" />
                                        </svg>
                                        New meal
                                    </li>
                                )}
                            </ol>
                        ) : (
                            <div className="saved-collection-empty journal-empty">
                                {/* One quiet button: the message, then ＋. */}
                                <button
                                    type="button"
                                    className="journal-empty-add"
                                    disabled={Boolean(liftedId)}
                                    onClick={openAddMeal}
                                >
                                    <span>No meals for this day yet.</span>
                                    <span>
                                        Click here to add your first meal.
                                    </span>
                                    <span className="journal-empty-add-icon">
                                        <svg
                                            viewBox="0 0 24 24"
                                            aria-hidden="true"
                                        >
                                            <path d="M12 5v14M5 12h14" />
                                        </svg>
                                    </span>
                                </button>
                            </div>
                        )}
                    </div>
                    <div
                        id="journal-foods-panel"
                        role="tabpanel"
                        aria-labelledby="journal-foods-tab"
                        hidden={view !== 'foods'}
                    >
                        {foods.length ? (
                            // The same rows as a recipe's Ingredients.
                            <div className="meal-ingredients journal-food-ingredients">
                                <ul
                                    className="ingredient-list"
                                    aria-label="Foods for the day"
                                >
                                    {foods.map((food, index) => (
                                        <li key={`${food.name}-${index}`}>
                                            <IngredientSectionRow
                                                ingredient={food}
                                                calorieScale={foodCalorieScale}
                                                showChevron
                                            />
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ) : (
                            <div className="saved-collection-empty journal-empty">
                                <p className="saved-collection-empty-title">
                                    No foods in your diary for this day
                                </p>
                            </div>
                        )}
                    </div>
                    <div
                        id="journal-nutrients-panel"
                        role="tabpanel"
                        aria-labelledby="journal-nutrients-tab"
                        hidden={view !== 'nutrients'}
                    >
                        {view === 'nutrients' && (
                            <div className="journal-nutrients-card">
                                <MealMicronutrients
                                    ingredients={ingredients}
                                    scope="day"
                                />
                            </div>
                        )}
                    </div>
                </>
            )}
            {mealMenu && (
                <CollectionContextMenu
                    name={mealMenu.entry.mealName}
                    x={mealMenu.x}
                    y={mealMenu.y}
                    trigger={mealMenu.trigger}
                    actions={mealMenuActions(mealMenu.entry, mealMenu.touch)}
                    onDelete={() => removeMeal(mealMenu.entry)}
                    onClose={closeMealMenu}
                />
            )}
            {foodMenu && foodMenu.entry.ingredients[foodMenu.index] && (
                <CollectionContextMenu
                    name={foodMenu.entry.ingredients[foodMenu.index].name}
                    x={foodMenu.x}
                    y={foodMenu.y}
                    trigger={foodMenu.trigger}
                    actions={[
                        {
                            label: 'Change Food',
                            icon: (
                                // Two arrows swapping, as Replace.
                                <path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5" />
                            ),
                            onSelect: () =>
                                changeFood(foodMenu.entry, foodMenu.index),
                        },
                        {
                            label: 'Duplicate',
                            icon: <DuplicateIconPaths />,
                            onSelect: () =>
                                void duplicateFood(
                                    foodMenu.entry,
                                    foodMenu.index,
                                ),
                        },
                    ]}
                    onDelete={() => {
                        setFoodMenu(null);
                        void deleteFood(foodMenu.entry, foodMenu.index);
                    }}
                    onClose={closeFoodMenu}
                />
            )}
            {isActive && addingMeal && (
                <AddMealSheet
                    onClose={() => setAddingMeal(false)}
                    onAddRecipe={addRecipeToPlan}
                    onManual={startNewMeal}
                />
            )}
            {mealAdded > 0 && (
                <ActionToast
                    key={mealAdded}
                    message="Meal added."
                    placement="floating"
                    colors={successToastColors}
                    onClose={() => setMealAdded(0)}
                />
            )}
            {menuToast && (
                <ActionToast
                    key={menuToast.key}
                    message={menuToast.message}
                    placement="floating"
                    colors={menuToast.failed ? undefined : successToastColors}
                    action={menuToast.action}
                    onClose={() => setMenuToast(null)}
                />
            )}
            {undoToast}
            {discardToast.undoToast}
            {moveToast.undoToast}
            {isActive && view === 'meals' && (
                <FoodRemoveZone
                    // Once the held food moves (its menu closes), as a
                    // hold is the menu and a move the drag.
                    shown={
                        Boolean(draggedFood) && foodDrag.byTouch && !foodMenu
                    }
                    active={foodDrag.mode === 'remove'}
                />
            )}
            {draggedFood && (
                <IngredientDragGhost
                    ghostRef={foodDrag.ghostRef}
                    ingredient={draggedFood}
                    copying={foodDrag.copying && foodDrag.mode === 'move'}
                    removing={foodDrag.mode === 'remove'}
                    byTouch={foodDrag.byTouch}
                />
            )}
        </section>
    );
}
