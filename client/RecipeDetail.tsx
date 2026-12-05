import { flushSync } from 'react-dom';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Recipe } from '../shared/types/recipe';
import type {
    GenerateMealResponse,
    IngredientInfo,
    MealIngredient,
    UserIngredient,
} from '../shared/types/types';
import { CancelButton, ConfirmButton } from './components/ConfirmCancelButtons';
import { IngredientSectionActions } from './components/IngredientSection';
import { useIngredientSectionSave } from './hooks/useIngredientSectionSave';
import { useUndoToast } from './hooks/useUndoToast';
import { useSaveOnLeave } from './hooks/useSaveOnLeave';
import MealResult from './meal-generator/components/MealResult';
import { fillRecipeNutrition } from './services/recipeService';
import {
    fillMissingRecipeNutrition,
    type RecipeNutritionEnrichment,
} from './utils/recipeNutrition';
import { calorieScale } from './utils/nutrition';
import { dismissKeyboard } from './utils/revealAboveKeyboard';
import { recipeServings } from './utils/servings';
import RecipeServings from './components/RecipeServings';
import type { PhotoActions } from './components/PhotoPicker';
import RecipePhotoPicker from './components/RecipePhotoPicker';
import { useCalorieBars } from './settings';
import IngredientListEditor, {
    type IngredientListEditorHandle,
} from './components/IngredientListEditor';
import RecipeSeasonings, {
    type RecipeSeasoningsHandle,
} from './components/RecipeSeasonings';
import { useMediaQuery } from './hooks/useMediaQuery';
import { LISTING_QUERY } from './utils/breakpoints';
import './RecipeDetail.css';
import { toMeal } from './utils/recipeMeal';
import { savedSteps, stepsOf } from './utils/recipeSteps';

type EditSection = 'name' | 'ingredients' | 'seasonings' | 'steps';
const EMPTY_SAVED_INGREDIENTS: UserIngredient[] = [];

function sameIngredients(
    first: GenerateMealResponse['ingredients'],
    second: GenerateMealResponse['ingredients'],
) {
    const sortedKeys = (_key: string, value: unknown) =>
        value && typeof value === 'object' && !Array.isArray(value)
            ? Object.fromEntries(
                  Object.entries(value).sort(([a], [b]) => a.localeCompare(b)),
              )
            : value;
    return (
        JSON.stringify(first, sortedKeys) === JSON.stringify(second, sortedKeys)
    );
}

function completeIngredient(
    source: IngredientInfo,
): source is IngredientInfo &
    Required<
        Pick<
            IngredientInfo,
            | 'caloriesPer100g'
            | 'proteinPer100g'
            | 'carbohydratePer100g'
            | 'fatPer100g'
        >
    > {
    return (
        Number.isFinite(source.caloriesPer100g) &&
        Number.isFinite(source.proteinPer100g) &&
        Number.isFinite(source.carbohydratePer100g) &&
        Number.isFinite(source.fatPer100g)
    );
}

function withResolvedNutrition(
    ingredient: MealIngredient,
    nutrition: IngredientInfo,
): MealIngredient {
    if (!completeIngredient(nutrition)) return ingredient;
    const resolved: MealIngredient = {
        ...ingredient,
        ...nutrition,
        name: ingredient.name,
        weight: ingredient.weight,
    };
    delete resolved.nutritionUnavailable;
    return resolved;
}

function recipeInput(meal: GenerateMealResponse) {
    const steps = savedSteps(stepsOf(meal.instructions, meal.stepPhotos));
    return {
        recipeName: meal.mealName.trim(),
        ingredients: meal.ingredients,
        instructions: steps.instructions,
        // Only what the recipe has had, so removing the last one clears it.
        ...((steps.stepPhotos ?? meal.stepPhotos) && {
            stepPhotos: steps.stepPhotos ?? [],
        }),
        ...(meal.notes !== undefined && { notes: meal.notes.trim() }),
        ...(meal.seasonings && { seasonings: meal.seasonings }),
    };
}

function sectionIsUnchanged(
    section: EditSection,
    input: ReturnType<typeof recipeInput>,
    original: GenerateMealResponse,
) {
    if (section === 'name') return input.recipeName === original.mealName;
    if (section === 'ingredients')
        return sameIngredients(input.ingredients, original.ingredients);
    if (section === 'seasonings')
        return (
            JSON.stringify(input.seasonings ?? []) ===
            JSON.stringify(original.seasonings ?? [])
        );
    const before = recipeInput(original);
    return (
        JSON.stringify(input.instructions) ===
            JSON.stringify(before.instructions) &&
        JSON.stringify(input.stepPhotos ?? []) ===
            JSON.stringify(before.stepPhotos ?? []) &&
        (input.notes ?? '') === (before.notes ?? '')
    );
}

function SectionActions({
    section,
    saving,
    uploading = false,
    onSave,
    onCancel,
}: {
    section: EditSection;
    saving: boolean;
    /** A step photo is still uploading: ✓ waits for it. */
    uploading?: boolean;
    onSave: () => void;
    onCancel: () => void;
}) {
    return (
        <div className="recipe-detail-edit-actions">
            <CancelButton
                label={`Cancel ${section} changes`}
                title="Cancel changes"
                disabled={saving}
                onClick={onCancel}
            />
            <ConfirmButton
                className="recipe-detail-save-section"
                label={
                    saving
                        ? `Saving ${section} changes`
                        : `Save ${section} changes`
                }
                title={saving ? 'Saving changes' : 'Save changes'}
                busy={saving || uploading}
                disabled={saving || uploading}
                onClick={onSave}
            />
        </div>
    );
}

const NAME_FORM_ID = 'recipe-name-form';

/** Name editing state for the app header's ✕ / ✓. */
export type RecipeNameEditor = { formId: string; saving: boolean };

export default function RecipeDetail({
    recipe,
    savedIngredients = EMPTY_SAVED_INGREDIENTS,
    onSave,
    startInEditMode = false,
    variant = 'recipe',
    onSavedRecipesChange,
    onNameEditingChange,
    photoActions,
}: {
    recipe: Recipe;
    savedIngredients?: UserIngredient[];
    onSave?: (recipe: Recipe) => Promise<Recipe>;
    startInEditMode?: boolean;
    /**
     * 'plan-meal' shows a My Diary meal as a recipe: its ingredients can be
     * edited (saved back to the plan through onSave) and it can be starred
     * into My Recipes, since it may not be saved there yet. Its name and
     * ingredients save back to the plan; plan meals have no steps.
     */
    variant?: 'recipe' | 'plan-meal';
    onSavedRecipesChange?: () => void;
    /**
     * Name edits are confirmed from the app header (✕ / ✓), so the field
     * keeps the heading's full width and the page never reflows.
     */
    onNameEditingChange?: (editor: RecipeNameEditor | null) => void;
    /** Saves the recipe's photos; the cover is shown as its picture. */
    photoActions?: PhotoActions;
}) {
    const planMeal = variant === 'plan-meal';
    const wide = useMediaQuery(LISTING_QUERY);
    const [originalMeal, setOriginalMeal] = useState(() => toMeal(recipe));
    const [meal, setMeal] = useState(originalMeal);
    // How many servings the batch makes: the stepper saves it on its own,
    // a moment after the last tap, whatever else is being edited.
    const [servings, setServings] = useState(() =>
        recipeServings(recipe.servings),
    );
    const savedServings = useRef(servings);
    const servingsTimer = useRef<number | undefined>(undefined);
    const saveServingsRef = useRef<(() => void) | undefined>(undefined);
    const [section, setSection] = useState<EditSection | null>(
        startInEditMode ? 'ingredients' : null,
    );
    const [saving, setSaving] = useState(false);
    const [uploadingStepPhotos, setUploadingStepPhotos] = useState(false);
    const [error, setError] = useState('');
    const [journalEntryId, setJournalEntryId] = useState<string | null>(null);
    const ingredientFeedback = useIngredientSectionSave();
    // Removing an ingredient only edits the draft, so Undo puts it back.
    const removalUndo = useUndoToast();
    const pending = useRef(false);
    const mealRef = useRef(meal);
    const listEditor = useRef<IngredientListEditorHandle>(null);
    const seasoningsField = useRef<RecipeSeasoningsHandle>(null);
    const nutritionFoundDuringSave = useRef<RecipeNutritionEnrichment[]>([]);
    const ingredientCalorieScale = useMemo(
        () => calorieScale(originalMeal.ingredients),
        [originalMeal.ingredients],
    );

    function updateMeal(
        next:
            | GenerateMealResponse
            | ((current: GenerateMealResponse) => GenerateMealResponse),
    ) {
        const updated =
            typeof next === 'function' ? next(mealRef.current) : next;
        mealRef.current = updated;
        setMeal(updated);
    }

    function applyResolvedNutrition(
        index: number,
        nutrition: IngredientInfo,
        expectedName?: string,
    ) {
        updateMeal((current) => {
            const existing = current.ingredients[index];
            if (
                !existing?.nutritionUnavailable ||
                (expectedName && existing.name !== expectedName)
            )
                return current;
            const resolved = withResolvedNutrition(existing, nutrition);
            if (resolved === existing) return current;
            const ingredients = [...current.ingredients];
            ingredients[index] = resolved;
            return { ...current, ingredients };
        });
    }

    function persistFoundNutrition(enrichments: RecipeNutritionEnrichment[]) {
        if (!recipe.id || !enrichments.length) return;
        void fillRecipeNutrition(recipe.id, enrichments).catch(() => {
            // Cached lookup data can be persisted on the next recipe visit.
        });
    }

    function saveFoundNutrition(enrichments: RecipeNutritionEnrichment[]) {
        const ingredients = fillMissingRecipeNutrition(
            mealRef.current.ingredients,
            enrichments,
        );
        if (ingredients === mealRef.current.ingredients) return;
        updateMeal((current) => ({ ...current, ingredients }));
        setOriginalMeal((current) => {
            const originalIngredients = fillMissingRecipeNutrition(
                current.ingredients,
                enrichments,
            );
            return originalIngredients === current.ingredients
                ? current
                : { ...current, ingredients: originalIngredients };
        });
        if (pending.current) {
            nutritionFoundDuringSave.current.push(...enrichments);
        } else {
            persistFoundNutrition(enrichments);
        }
    }

    /** A row swiped away while editing: Undo puts it back where it was. */
    function ingredientRemoved(ingredient: MealIngredient, index: number) {
        removalUndo.show('Ingredient removed.', () =>
            updateMeal((current) => {
                const at = Math.min(index, current.ingredients.length);
                return {
                    ...current,
                    ingredients: [
                        ...current.ingredients.slice(0, at),
                        ingredient,
                        ...current.ingredients.slice(at),
                    ],
                };
            }),
        );
    }

    function startSection(next: EditSection) {
        if (pending.current) return;
        removalUndo.dismiss();
        updateMeal(originalMeal);
        setSection(next);
        setError('');
    }

    function cancelSection() {
        if (pending.current) return;
        removalUndo.dismiss();
        dismissKeyboard();
        updateMeal(originalMeal);
        setSection(null);
        setError('');
    }

    async function saveSection() {
        if (pending.current || !section || uploadingStepPhotos) return;
        removalUndo.dismiss();
        if (section === 'ingredients' && listEditor.current) {
            // A name still in its field counts, and lookups under way finish.
            const ingredients = await listEditor.current.settle();
            updateMeal((current) => ({ ...current, ingredients }));
        }
        if (section === 'seasonings' && seasoningsField.current) {
            // A name still in the new row counts; emptied rows go.
            const seasonings = seasoningsField.current.settle();
            updateMeal((current) => ({ ...current, seasonings }));
        }
        const current = mealRef.current;
        const input = recipeInput(current);
        if (!input.recipeName) {
            setError('Enter a recipe name.');
            return;
        }
        if (!input.ingredients.length) {
            setError('Add at least one ingredient.');
            return;
        }
        if (sectionIsUnchanged(section, input, originalMeal)) {
            dismissKeyboard();
            updateMeal(originalMeal);
            setSection(null);
            setError('');
            return;
        }

        dismissKeyboard();
        pending.current = true;
        setSaving(true);
        setError('');
        const savedSection = section;
        if (savedSection === 'ingredients') setSection(null);
        try {
            let updated: Recipe | undefined;
            if (savedSection === 'ingredients') {
                await ingredientFeedback.save(async () => {
                    updated = await onSave?.({ ...recipe, ...input, servings });
                });
            } else {
                updated = await onSave?.({ ...recipe, ...input, servings });
            }
            if (!updated) return;
            const saved = toMeal(updated);
            const enriched = {
                ...saved,
                ingredients: fillMissingRecipeNutrition(
                    saved.ingredients,
                    nutritionFoundDuringSave.current,
                ),
            };
            setOriginalMeal(enriched);
            updateMeal(enriched);
            savedServings.current = recipeServings(updated.servings);

            // Updated in place: remounting the recipe made it flash.
            setSection(null);
        } catch {
            if (savedSection === 'ingredients') setSection(savedSection);
            setError(
                'Could not save your changes. Your edits are still here; please try again.',
            );
        } finally {
            pending.current = false;
            const foundDuringSave = nutritionFoundDuringSave.current.splice(0);
            persistFoundNutrition(foundDuringSave);
            setSaving(false);
        }
    }

    function changeServings(next: number) {
        setServings(next);
        setError('');
        window.clearTimeout(servingsTimer.current);
        const save = async () => {
            servingsTimer.current = undefined;
            saveServingsRef.current = undefined;
            if (next === savedServings.current) return;
            const previous = savedServings.current;
            savedServings.current = next;
            try {
                // The saved recipe with the new count; drafts stay drafts.
                await onSave?.({
                    ...recipe,
                    ...recipeInput(originalMeal),
                    servings: next,
                });
            } catch {
                savedServings.current = previous;
                setServings(previous);
                setError('Could not save the servings. Please try again.');
            }
        };
        saveServingsRef.current = () => void save();
        servingsTimer.current = window.setTimeout(save, 600);
    }

    // Leaving the page right after a tap still saves it.
    useEffect(
        () => () => {
            window.clearTimeout(servingsTimer.current);
            saveServingsRef.current?.();
        },
        [],
    );

    const editingName = section === 'name';
    // A tap outside the name field (not a scroll), leaving the page or
    // hiding the app saves the name like ✓; only ✕ or Esc cancels.
    const rootRef = useRef<HTMLDivElement>(null);
    const showCalorieBars = useCalorieBars();
    // Ingredients and seasonings too: a tap outside them saves like ✓, as
    // on My Diary (their sheets, menus and Undo toasts are part of it).
    useSaveOnLeave({
        active: section === 'ingredients',
        // Servings sit with the ingredients (and save on their own).
        containers: () => [
            rootRef.current?.querySelector('.recipe-servings'),
            rootRef.current?.querySelector('.meal-ingredients'),
        ],
        onLeave: () => void saveSection(),
    });
    useSaveOnLeave({
        active: section === 'seasonings',
        containers: () => [
            rootRef.current?.querySelector('.recipe-seasonings'),
        ],
        onLeave: () => void saveSection(),
    });
    useSaveOnLeave({
        active: editingName,
        containers: () => [
            rootRef.current?.querySelector('.meal-result-name-input'),
        ],
        // An emptied name goes back to the old one rather than nagging.
        onLeave: () =>
            mealRef.current.mealName.trim()
                ? void saveSection()
                : cancelSection(),
    });
    // Before paint, so the header and the name field switch together.
    useLayoutEffect(() => {
        if (!editingName) return;
        onNameEditingChange?.({ formId: NAME_FORM_ID, saving });
        return () => onNameEditingChange?.(null);
    }, [editingName, saving, onNameEditingChange]);

    const actions = section ? (
        <SectionActions
            section={section}
            saving={saving}
            uploading={uploadingStepPhotos}
            onSave={saveSection}
            onCancel={cancelSection}
        />
    ) : null;

    return (
        <div
            className={`recipe-detail${showCalorieBars ? '' : ' hide-calorie-bars'}`}
            ref={rootRef}
        >
            <span className="recipe-detail-saving-announcement" role="status">
                {saving && section ? 'Saving changes…' : ''}
            </span>
            {error && (
                <p className="recipe-detail-error" role="alert">
                    {error}
                </p>
            )}
            {editingName && (
                // The header ✕ / ✓ (and Enter / Esc in the field) reset or
                // submit this form.
                <form
                    id={NAME_FORM_ID}
                    hidden
                    onSubmit={(event) => {
                        event.preventDefault();
                        void saveSection();
                    }}
                    onReset={(event) => {
                        event.preventDefault();
                        cancelSection();
                    }}
                />
            )}
            <div aria-busy={saving} inert={saving}>
                <MealResult
                    summaryVariant="card"
                    // Wide screens: an Airbnb listing (details beside a
                    // sticky card with Add to My Diary); phones unchanged.
                    layout={wide ? 'listing' : 'stacked'}
                    listingVariant="recipe"
                    meal={meal}
                    originalMeal={originalMeal}
                    onChange={updateMeal}
                    showBookmark={planMeal}
                    onSavedRecipesChange={onSavedRecipesChange}
                    showPartialNutrition
                    servings={servings}
                    photo={
                        // View only without actions (a shared recipe's).
                        (photoActions || recipe.photoUrl) && (
                            <RecipePhotoPicker
                                photos={recipe}
                                actions={photoActions}
                            />
                        )
                    }
                    servingsControl={
                        planMeal ? undefined : (
                            <RecipeServings
                                servings={servings}
                                onChange={changeServings}
                            />
                        )
                    }
                    journalControl={{
                        entryId: journalEntryId,
                        onChange: setJournalEntryId,
                    }}
                    // The + stays while editing (adding the values on screen), so
                    // the header never changes.
                    showJournalButton={!planMeal}
                    showWeightControls={section === 'ingredients'}
                    // Edit mode hides the › but keeps its space, so names
                    // wrap the same and rows never move.
                    showIngredientChevron={
                        section === 'ingredients' ? 'space' : true
                    }
                    onNameEdit={() => startSection('name')}
                    nameEditDisabled={Boolean(section)}
                    nameFormId={NAME_FORM_ID}
                    onNameChange={
                        section === 'name'
                            ? (name) =>
                                  updateMeal((current) => ({
                                      ...current,
                                      mealName: name,
                                  }))
                            : undefined
                    }
                    ingredientActions={
                        section === 'ingredients' ? (
                            <IngredientSectionActions
                                editing
                                saving={saving}
                                onSave={saveSection}
                                onCancel={cancelSection}
                            />
                        ) : !section ? (
                            <IngredientSectionActions
                                editing={false}
                                onEdit={() => startSection('ingredients')}
                            />
                        ) : undefined
                    }
                    ingredientEditing={section === 'ingredients'}
                    ingredientFeedback={ingredientFeedback}
                    onIngredientNutritionResolved={applyResolvedNutrition}
                    onNutritionFound={saveFoundNutrition}
                    // Shown, edited and added to exactly as on My Diary.
                    ingredientList={
                        <>
                            <IngredientListEditor
                                ref={listEditor}
                                ingredients={meal.ingredients}
                                editing={section === 'ingredients'}
                                onStartEditing={() =>
                                    startSection('ingredients')
                                }
                                disabled={
                                    saving ||
                                    (section !== null &&
                                        section !== 'ingredients')
                                }
                                onChange={(update) =>
                                    updateMeal((current) => ({
                                        ...current,
                                        ingredients: update(
                                            current.ingredients,
                                        ),
                                    }))
                                }
                                onRemove={ingredientRemoved}
                                savedIngredients={savedIngredients}
                                calorieScale={ingredientCalorieScale}
                            />
                        </>
                    }
                    // Plan meals keep ingredients only.
                    afterIngredients={
                        !planMeal && (
                            <RecipeSeasonings
                                ref={seasoningsField}
                                seasonings={meal.seasonings ?? []}
                                editing={section === 'seasonings'}
                                disabled={saving}
                                onStartEditing={
                                    section
                                        ? undefined
                                        : () => startSection('seasonings')
                                }
                                onChange={(update) =>
                                    updateMeal((current) => ({
                                        ...current,
                                        seasonings: update(
                                            current.seasonings ?? [],
                                        ),
                                    }))
                                }
                                headerAction={
                                    section === 'seasonings' ? (
                                        actions
                                    ) : !section ? (
                                        <IngredientSectionActions
                                            editing={false}
                                            editLabel="Edit seasonings"
                                            onEdit={() => {
                                                flushSync(() =>
                                                    startSection('seasonings'),
                                                );
                                                // Straight to typing the next
                                                // one (within the tap, so the
                                                // keyboard opens).
                                                seasoningsField.current?.focusNew();
                                            }}
                                        />
                                    ) : undefined
                                }
                            />
                        )
                    }
                    onStepsEdit={
                        section || planMeal
                            ? undefined
                            : () => startSection('steps')
                    }
                    stepsActions={section === 'steps' ? actions : undefined}
                    instructionEditor={
                        section === 'steps'
                            ? {
                                  editing: true,
                                  onChange: (update) =>
                                      updateMeal((current) => {
                                          const steps = update(
                                              stepsOf(
                                                  current.instructions,
                                                  current.stepPhotos,
                                              ),
                                          );
                                          const stepPhotos = steps.map(
                                              ({ photos }) => photos,
                                          );
                                          return {
                                              ...current,
                                              instructions: steps.map(
                                                  ({ text }) => text,
                                              ),
                                              // Only once a step has had a
                                              // photo, so text edits never
                                              // write the photo column.
                                              ...((current.stepPhotos ||
                                                  stepPhotos.some(
                                                      (photos) => photos.length,
                                                  )) && { stepPhotos }),
                                          };
                                      }),
                                  onUploadingChange: setUploadingStepPhotos,
                                  disabled: saving,
                              }
                            : undefined
                    }
                />
            </div>
            {removalUndo.undoToast}
        </div>
    );
}
