import {
    forwardRef,
    useCallback,
    useContext,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { flushSync } from 'react-dom';
import { useAddedRowFade } from '../hooks/useRowExit';
import type {
    IngredientInfo,
    MealIngredient,
    UserIngredient,
} from '../../shared/types/types';
import { RecipeIngredientNameInput } from '../CreateRecipe';
import { useSheetRenameKeys } from '../hooks/useSheetRenameKeys';
import { useTappedRecently } from '../hooks/useTappedRecently';
import { IngredientCollectionContext } from '../ingredients/IngredientCollectionContext';
import IngredientThumbnail from '../meal-generator/components/IngredientThumbnail';
import SwipeableIngredientRow from '../meal-generator/components/SwipeableIngredientRow';
import { findCommonQuickAddIngredient } from '../meal-generator/components/commonQuickAddIngredients';
import {
    getCachedIngredientNutrition,
    getIngredientNutrition,
} from '../services/micronutrientService';
import { normalizeIngredientName } from '../utils/Ingredient';
import { fromSheet, newIngredient } from '../utils/mealIngredient';
import { calorieScale } from '../utils/nutrition';
import {
    pieceWeightOf,
    withTypedAmount,
    type TypedAmount,
} from '../utils/pieces';
import { revealAboveKeyboard } from '../utils/revealAboveKeyboard';
import { amountOf, amountStep, weightFromAmount } from '../utils/servings';
import CloseIcon from './CloseIcon';
import IngredientSectionRow from './IngredientSectionRow';
import '../MyJournal.css';

export type IngredientListEditorHandle = {
    /**
     * The list as it should be saved: a name still in its field is added (or
     * a correction applied), and lookups already running are waited for.
     */
    settle: () => Promise<MealIngredient[]>;
};

/** Fills a looked-up food's nutrition into an ingredient that had none. */
function withResolvedNutrition(
    ingredient: MealIngredient,
    nutrition: IngredientInfo,
): MealIngredient {
    if (
        !ingredient.nutritionUnavailable ||
        [
            nutrition.caloriesPer100g,
            nutrition.proteinPer100g,
            nutrition.carbohydratePer100g,
            nutrition.fatPer100g,
        ].some((value) => !Number.isFinite(value) || Number(value) < 0)
    )
        return ingredient;
    const resolved: MealIngredient = {
        ...nutrition,
        ...ingredient,
        caloriesPer100g: nutrition.caloriesPer100g!,
        proteinPer100g: nutrition.proteinPer100g!,
        carbohydratePer100g: nutrition.carbohydratePer100g!,
        fatPer100g: nutrition.fatPer100g!,
        resolvedName: nutrition.resolvedName ?? nutrition.name,
        nutritionSource:
            nutrition.nutritionSource ?? ingredient.nutritionSource,
    };
    delete resolved.nutritionUnavailable;
    return resolved;
}

/**
 * An ingredient list shown and entered exactly like My Diary's meals (same
 * rows, fields and styles): underlined name and weight fields, Enter from
 * a name to its weight to the next name, a tapped name corrects it, a
 * countable food's unit switches grams ↔ pieces, and a small ＋ adds one.
 * Out of edit mode (`editing` false) the rows are read-only, keeping every
 * metric, and a tapped weight or the ＋ starts editing (`onStartEditing`).
 */
const IngredientListEditor = forwardRef<
    IngredientListEditorHandle,
    {
        ingredients: MealIngredient[];
        onChange: (
            update: (ingredients: MealIngredient[]) => MealIngredient[],
        ) => void;
        savedIngredients: UserIngredient[];
        disabled?: boolean;
        /** False shows the rows read-only; defaults to always editing. */
        editing?: boolean;
        /** Enters edit mode, rendering it at once (called in flushSync). */
        onStartEditing?: () => void;
        /** A row swiped away, e.g. to offer Undo. */
        onRemove?: (ingredient: MealIngredient, index: number) => void;
        /** A fixed calorie bar scale; defaults to the list's own. */
        calorieScale?: number;
    }
>(function IngredientListEditor(
    {
        ingredients,
        onChange,
        savedIngredients,
        disabled = false,
        editing = true,
        onStartEditing,
        onRemove,
        calorieScale: fixedScale,
    },
    ref,
) {
    // The latest list, so handlers running in one event see each other's
    // changes before React renders.
    // A food added while editing fades in.
    const rowsRef = useRef<HTMLUListElement>(null);
    useAddedRowFade(rowsRef, ingredients.length, editing);
    const listRef = useRef(ingredients);
    useLayoutEffect(() => {
        listRef.current = ingredients;
    }, [ingredients]);
    const [weightDrafts, setWeightDrafts] = useState<Record<number, string>>(
        {},
    );
    // A new recipe opens with the name field ready (not focused, so the
    // recipe's name is typed first).
    const [adding, setAdding] = useState(editing && !ingredients.length);
    const addingRef = useRef(adding);
    const [ingredientName, setIngredientName] = useState('');
    const [renaming, setRenaming] = useState<{
        index: number;
        value: string;
    } | null>(null);
    const renamingRef = useRef(renaming);
    const [openSwipeIndex, setOpenSwipeIndex] = useState<number | null>(null);
    const [typing, setTyping] = useState(false);
    const [lookingUp, setLookingUp] = useState(() => new Set<string>());
    const pendingNutrition = useRef(
        new Map<string, Promise<IngredientInfo | undefined>>(),
    );
    const cancelAddIntent = useRef(false);
    const focusOnOpen = useRef(false);
    const tappedRecently = useTappedRecently();
    const contentRef = useRef<HTMLDivElement>(null);
    const renameKeys = useSheetRenameKeys();
    const ingredientCollection = useContext(IngredientCollectionContext);
    const scale = fixedScale ?? calorieScale(ingredients);
    // Lookups finishing after the list is gone (cancelled) change nothing.
    const alive = useRef(true);
    useLayoutEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);

    // Leaving edit mode (✓, ✕ or a tap outside) clears what was being
    // typed, so the list is reused in place rather than remounted.
    useLayoutEffect(() => {
        if (editing) return;
        addingRef.current = false;
        renamingRef.current = null;
        setAdding(false);
        setRenaming(null);
        setIngredientName('');
        setWeightDrafts({});
        setTyping(false);
        setOpenSwipeIndex(null);
    }, [editing]);

    function update(next: (current: MealIngredient[]) => MealIngredient[]) {
        listRef.current = next(listRef.current);
        onChange(next);
    }

    // Focus only when asked (＋, Enter on a weight), never on first render.
    const focusComposer = useCallback((node: HTMLInputElement | null) => {
        if (node && focusOnOpen.current) {
            focusOnOpen.current = false;
            node.focus({ preventScroll: true });
        }
    }, []);

    function startNutritionLookup(name: string) {
        const key = normalizeIngredientName(name);
        const existing = pendingNutrition.current.get(key);
        if (existing) return existing;
        const request = getIngredientNutrition(name).catch(() => undefined);
        pendingNutrition.current.set(key, request);
        setLookingUp((current) => new Set(current).add(key));
        void request
            .then((nutrition) => {
                if (!nutrition || !alive.current) return;
                update((current) =>
                    current.map((ingredient) =>
                        normalizeIngredientName(ingredient.name) === key
                            ? withResolvedNutrition(ingredient, nutrition)
                            : ingredient,
                    ),
                );
            })
            .finally(() => {
                if (pendingNutrition.current.get(key) !== request) return;
                pendingNutrition.current.delete(key);
                setLookingUp((current) => {
                    const next = new Set(current);
                    next.delete(key);
                    return next;
                });
            });
        return request;
    }

    /** The best nutrition already known for a typed name, before any lookup. */
    function ingredientFromName(name: string): MealIngredient {
        const key = normalizeIngredientName(name);
        const cached = getCachedIngredientNutrition(name);
        return newIngredient(
            listRef.current.find(
                (ingredient) =>
                    !ingredient.nutritionUnavailable &&
                    [ingredient.name, ingredient.resolvedName].some(
                        (candidate) =>
                            candidate &&
                            normalizeIngredientName(candidate) === key,
                    ),
            ) ??
                savedIngredients.find(
                    (ingredient) =>
                        normalizeIngredientName(ingredient.name) === key,
                ) ??
                findCommonQuickAddIngredient(name) ??
                (cached
                    ? {
                          ...cached,
                          name,
                          resolvedName: cached.resolvedName ?? cached.name,
                      }
                    : { name }),
        );
    }

    function composerInput() {
        return contentRef.current?.querySelector<HTMLInputElement>(
            '.journal-ingredient-composer input',
        );
    }

    function weightInput(index: number) {
        return contentRef.current?.querySelectorAll<HTMLInputElement>(
            '.journal-ingredient-edit-row input[type="number"]',
        )[index];
    }

    /** Opens the name field, rendered at once so focus lands in the tap. */
    function openComposer() {
        focusOnOpen.current = true;
        flushSync(() => {
            addingRef.current = true;
            setAdding(true);
        });
        const input = composerInput();
        if (input && document.activeElement !== input) {
            focusOnOpen.current = false;
            input.focus({ preventScroll: true });
        }
    }

    function closeComposer() {
        if (composerInput() === document.activeElement) setTyping(false);
        addingRef.current = false;
        setIngredientName('');
        setAdding(false);
    }

    /**
     * Adds the typed ingredient. Enter (or a picked suggestion) moves
     * straight to its weight, keeping the keyboard up; Enter on an empty
     * name finishes adding.
     */
    function commitIngredient(
        name: string,
        selected?: IngredientInfo,
        submitted = false,
        amount?: TypedAmount,
    ) {
        const trimmed = name.trim();
        if (!addingRef.current || cancelAddIntent.current) return;
        if (!trimmed) {
            if (submitted) closeComposer();
            return;
        }
        addingRef.current = false;
        // "2 walnuts" or "10g walnuts": the amount comes with the name.
        const added = withTypedAmount(
            selected ? newIngredient(selected) : ingredientFromName(trimmed),
            amount,
        );
        if (submitted) {
            const index = listRef.current.length;
            flushSync(() => update((current) => [...current, added]));
            weightInput(index)?.focus({ preventScroll: true });
        } else {
            update((current) => [...current, added]);
        }
        if (added.nutritionUnavailable) void startNutritionLookup(trimmed);
        closeComposer();
    }

    function updateRenaming(next: { index: number; value: string } | null) {
        renamingRef.current = next;
        setRenaming(next);
    }

    /** A tapped name becomes its search field, filled in, caret at the end. */
    function startRename(index: number) {
        const ingredient = listRef.current[index];
        if (!ingredient || disabled) return;
        setOpenSwipeIndex(null);
        flushSync(() => updateRenaming({ index, value: ingredient.name }));
        const input = contentRef.current?.querySelector<HTMLInputElement>(
            '.journal-ingredient-rename input',
        );
        if (!input) return;
        input.focus({ preventScroll: true });
        input.setSelectionRange(input.value.length, input.value.length);
    }

    function cancelRename() {
        if (!renamingRef.current) return;
        setTyping(false);
        updateRenaming(null);
    }

    function commitRename(name: string, selected?: IngredientInfo) {
        const rename = renamingRef.current;
        if (!rename) return;
        cancelRename();
        renameIngredient(rename.index, name, selected);
    }

    /** A new name and that name's nutrition, keeping the weight. */
    function renameIngredient(
        index: number,
        name: string,
        selected?: IngredientInfo,
    ) {
        const trimmed = name.trim();
        const current = listRef.current[index];
        if (!trimmed || !current) return;
        let renamed: MealIngredient;
        if (
            !selected &&
            normalizeIngredientName(trimmed) ===
                normalizeIngredientName(current.name)
        ) {
            if (trimmed === current.name) return;
            renamed = { ...current, name: trimmed };
        } else {
            const replacement = selected
                ? newIngredient(selected)
                : ingredientFromName(trimmed);
            renamed = {
                ...replacement,
                name: selected ? replacement.name : trimmed,
                weight: current.weight,
            };
        }
        update((list) =>
            list.map((ingredient, itemIndex) =>
                itemIndex === index ? renamed : ingredient,
            ),
        );
        clearWeightDraft(index);
        if (renamed.nutritionUnavailable)
            void startNutritionLookup(renamed.name);
    }

    function clearWeightDraft(index: number) {
        setWeightDrafts((drafts) => {
            const next = { ...drafts };
            delete next[index];
            return next;
        });
    }

    /** The amount typed or stepped (grams, pieces or servings). */
    function changeWeight(index: number, value: string) {
        setWeightDrafts((current) => ({ ...current, [index]: value }));
        if (
            value !== '' &&
            (!Number.isFinite(Number(value)) || Number(value) < 0)
        )
            return;
        update((current) =>
            current.map((ingredient, itemIndex) =>
                itemIndex === index
                    ? {
                          ...ingredient,
                          weight:
                              value === ''
                                  ? 0
                                  : weightFromAmount(ingredient, Number(value)),
                      }
                    : ingredient,
            ),
        );
    }

    function stepAmount(index: number, direction: 1 | -1) {
        const ingredient = listRef.current[index];
        if (!ingredient) return;
        changeWeight(
            index,
            String(
                Math.max(
                    0,
                    amountOf(ingredient) + direction * amountStep(ingredient),
                ),
            ),
        );
    }

    /** Grams ↔ pieces; the weight stays, only how it is counted changes. */
    function toggleUnit(index: number) {
        update((current) =>
            current.map((ingredient, itemIndex) => {
                if (itemIndex !== index) return ingredient;
                if (ingredient.pieceWeight !== undefined) {
                    const grams = { ...ingredient };
                    delete grams.pieceWeight;
                    return grams;
                }
                const pieceWeight = pieceWeightOf(ingredient.name);
                return pieceWeight
                    ? { ...ingredient, pieceWeight }
                    : ingredient;
            }),
        );
        clearWeightDraft(index);
    }

    /** A fix or a rename from the row's nutrition sheet. */
    async function saveSheetNutrition(
        index: number,
        corrected: IngredientInfo,
        saveToUserIngredients: boolean,
        rename = false,
    ) {
        if (saveToUserIngredients) await ingredientCollection?.save(corrected);
        const name = listRef.current[index]?.name;
        if (rename && name) renameKeys.renamed(index, name, corrected.name);
        update((current) =>
            current.map((ingredient, itemIndex) =>
                itemIndex === index
                    ? fromSheet(ingredient, corrected, rename)
                    : ingredient,
            ),
        );
    }

    /** A sheet's lookup fills every same-named food that had none. */
    function resolveNutrition(name: string, nutrition: IngredientInfo) {
        const key = normalizeIngredientName(name);
        if (
            !listRef.current.some(
                (item) =>
                    item.nutritionUnavailable &&
                    normalizeIngredientName(item.name) === key,
            )
        )
            return;
        update((current) =>
            current.map((item) =>
                normalizeIngredientName(item.name) === key
                    ? withResolvedNutrition(item, nutrition)
                    : item,
            ),
        );
    }

    /** A tapped weight in view mode: edit mode with that weight focused. */
    function editWeight(index: number) {
        if (disabled || !onStartEditing) return;
        flushSync(onStartEditing);
        weightInput(index)?.focus({ preventScroll: true });
    }

    /** The ＋ in view mode: edit mode with the name field open. */
    function addFromView() {
        if (disabled || !onStartEditing) return;
        flushSync(onStartEditing);
        openComposer();
    }

    useImperativeHandle(ref, () => ({
        async settle() {
            const rename = renamingRef.current;
            if (rename) {
                updateRenaming(null);
                renameIngredient(rename.index, rename.value);
            }
            const pendingName = addingRef.current ? ingredientName.trim() : '';
            if (pendingName) {
                const added = ingredientFromName(pendingName);
                update((current) => [...current, added]);
                if (added.nutritionUnavailable)
                    void startNutritionLookup(pendingName);
                closeComposer();
            }
            // Briefly: a busy food database never holds up saving.
            await Promise.race([
                Promise.all(pendingNutrition.current.values()),
                new Promise((resolve) => setTimeout(resolve, 2500)),
            ]);
            return listRef.current;
        },
    }));

    // Entering a name or weight: the ＋ steps aside until done.
    const keyboardUp = editing && (adding || typing);

    return (
        <div
            ref={contentRef}
            className="ingredient-list-editor"
            onFocus={(event) => {
                if (
                    event.target.matches('input, textarea') &&
                    event.currentTarget.contains(event.target)
                )
                    setTyping(true);
            }}
            onBlur={(event) => {
                const next = event.relatedTarget;
                if (
                    !(next instanceof Element) ||
                    !next.matches('input, textarea') ||
                    !event.currentTarget.contains(next)
                ) {
                    setTyping(false);
                    // A phone's number pad has no Enter: its "next" key (→|)
                    // jumps from a weight to the page's next field. With no
                    // tap behind it, go on to the next ingredient instead.
                    if (
                        editing &&
                        next instanceof Element &&
                        next.matches('input, textarea') &&
                        event.target.matches('input[type="number"]') &&
                        !tappedRecently()
                    ) {
                        window.addEventListener(
                            'focusin',
                            (focus) => {
                                if (focus.target !== next) return;
                                focus.stopPropagation();
                                openComposer();
                            },
                            { capture: true, once: true },
                        );
                        return;
                    }
                    // Done entering: an empty name field gives way to the ＋.
                    if (
                        addingRef.current &&
                        !ingredientName.trim() &&
                        listRef.current.length
                    )
                        closeComposer();
                }
            }}
        >
            <ul
                ref={rowsRef}
                className={`journal-meal-ingredients${editing ? ' journal-meal-ingredients-editing' : ''}`}
            >
                {ingredients.map((ingredient, index) => (
                    <li
                        key={
                            editing
                                ? `${renameKeys.keyName(index, ingredient.name)}-${index}`
                                : `view-${index}`
                        }
                        className={
                            editing ? undefined : 'journal-ingredient-read-item'
                        }
                    >
                        {editing ? (
                            <SwipeableIngredientRow
                                name={ingredient.name}
                                enabled={!disabled}
                                open={openSwipeIndex === index}
                                onOpen={() => setOpenSwipeIndex(index)}
                                onClose={() => setOpenSwipeIndex(null)}
                                onRemove={() => {
                                    onRemove?.(ingredient, index);
                                    update((current) =>
                                        current.filter(
                                            (_, itemIndex) =>
                                                itemIndex !== index,
                                        ),
                                    );
                                    setWeightDrafts({});
                                    renameKeys.reset();
                                    setOpenSwipeIndex(null);
                                }}
                                menuDelete
                            >
                                <IngredientSectionRow
                                    ingredient={ingredient}
                                    calorieScale={scale}
                                    className="journal-ingredient-edit-row"
                                    // The name corrects; the picture opens the
                                    // nutrition sheet.
                                    showChevron="space"
                                    onNameClick={() => startRename(index)}
                                    onSaveNutrition={(corrected, save) =>
                                        saveSheetNutrition(
                                            index,
                                            corrected,
                                            save,
                                        )
                                    }
                                    onRenameNutrition={(renamed, save) =>
                                        saveSheetNutrition(
                                            index,
                                            renamed,
                                            save,
                                            true,
                                        )
                                    }
                                    nameEditor={
                                        renaming?.index === index && (
                                            <div
                                                className="journal-ingredient-rename"
                                                onKeyDown={(event) => {
                                                    if (event.key === 'Escape')
                                                        cancelRename();
                                                }}
                                                onBlur={() => {
                                                    // An emptied field keeps
                                                    // the old name.
                                                    if (renamingRef.current)
                                                        cancelRename();
                                                }}
                                            >
                                                <RecipeIngredientNameInput
                                                    value={renaming.value}
                                                    index={index}
                                                    focusInput={() => {}}
                                                    savedIngredients={
                                                        savedIngredients
                                                    }
                                                    onChange={(value) =>
                                                        updateRenaming({
                                                            index,
                                                            value,
                                                        })
                                                    }
                                                    onCommit={(
                                                        value,
                                                        selected,
                                                    ) =>
                                                        commitRename(
                                                            value,
                                                            selected,
                                                        )
                                                    }
                                                    onOpenSheet={() => {}}
                                                />
                                            </div>
                                        )
                                    }
                                    nutritionLookingUp={lookingUp.has(
                                        normalizeIngredientName(
                                            ingredient.name,
                                        ),
                                    )}
                                    onNutritionResolved={(nutrition) =>
                                        resolveNutrition(
                                            ingredient.name,
                                            nutrition,
                                        )
                                    }
                                    weightControls={{
                                        value:
                                            weightDrafts[index] ??
                                            String(amountOf(ingredient)),
                                        onChange: (value) =>
                                            changeWeight(index, value),
                                        // On to the next ingredient's name.
                                        onEnter: openComposer,
                                        onFocus: (input) => {
                                            // Typing replaces the weight.
                                            input.select();
                                            revealAboveKeyboard(input, 24);
                                        },
                                        onBlur: () => clearWeightDraft(index),
                                        onDecrease: () => stepAmount(index, -1),
                                        onIncrease: () => stepAmount(index, 1),
                                        onToggleUnit:
                                            ingredient.servingWeight ===
                                                undefined &&
                                            (ingredient.pieceWeight !==
                                                undefined ||
                                                pieceWeightOf(ingredient.name))
                                                ? () => toggleUnit(index)
                                                : undefined,
                                    }}
                                />
                            </SwipeableIngredientRow>
                        ) : (
                            <IngredientSectionRow
                                ingredient={ingredient}
                                calorieScale={scale}
                                className="journal-ingredient-read-row"
                                showChevron
                                // Kept while disabled (editWeight checks), so
                                // the weight never changes shape.
                                onWeightClick={
                                    onStartEditing
                                        ? () => editWeight(index)
                                        : undefined
                                }
                                nutritionLookingUp={lookingUp.has(
                                    normalizeIngredientName(ingredient.name),
                                )}
                                onNutritionResolved={(nutrition) =>
                                    resolveNutrition(ingredient.name, nutrition)
                                }
                            />
                        )}
                    </li>
                ))}
            </ul>
            {editing && adding && (
                <div className="journal-ingredient-composer">
                    <IngredientThumbnail
                        name={ingredientName || 'Ingredient'}
                    />
                    <RecipeIngredientNameInput
                        value={ingredientName}
                        index={ingredients.length}
                        focusInput={focusComposer}
                        savedIngredients={savedIngredients}
                        onChange={setIngredientName}
                        onCommit={commitIngredient}
                        enterKeyHint={ingredientName.trim() ? 'next' : 'done'}
                        onOpenSheet={() => {}}
                    />
                    {ingredients.length > 0 && (
                        <button
                            type="button"
                            aria-label="Cancel adding ingredient"
                            onPointerDown={() => {
                                cancelAddIntent.current = true;
                            }}
                            onPointerUp={() => {
                                cancelAddIntent.current = false;
                            }}
                            onPointerCancel={() => {
                                cancelAddIntent.current = false;
                            }}
                            onClick={closeComposer}
                        >
                            <CloseIcon />
                        </button>
                    )}
                </div>
            )}
            {/* A small ＋ under the weights, out of the way while typing;
                none on a read-only list (a shared recipe or day). */}
            {!keyboardUp && (editing || onStartEditing) && (
                <div className="journal-add-ingredient-row">
                    <button
                        type="button"
                        className="journal-add-ingredient"
                        aria-label="Add ingredient"
                        title="Add ingredient"
                        disabled={disabled}
                        onClick={editing ? openComposer : addFromView}
                    >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 6v12M6 12h12" />
                        </svg>
                    </button>
                </div>
            )}
        </div>
    );
});

export default IngredientListEditor;
