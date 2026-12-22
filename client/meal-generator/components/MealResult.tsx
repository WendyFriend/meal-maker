import {
    calorieScale,
    hasUnavailableNutrition,
    knownNutritionIngredients,
    macroPercentagesOf,
    missingNutritionNames,
    totalFiber,
    totalNutrition,
} from '../../utils/nutrition';
import {
    useContext,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import './MealResult.css';
import { useAutoGrowTextarea } from '../../hooks/useAutoGrowTextarea';
import LogMealButton, {
    type JournalControl,
} from '../../journal/LogMealButton';
import ActionToast from '../../components/ActionToast';
import { successToastColors } from '../../components/actionToastColors';
import ResetIcon from '../../components/ResetIcon';
import type {
    GenerateMealResponse,
    IngredientInfo,
} from '../../../shared/types/types';
import NutritionOverview from './NutritionOverview';
import { DetailTabPanel, DetailTabs } from '../../components/DetailTabs';
import MealMicronutrients from './MealMicronutrients';
import MealInstructions, { type InstructionEditor } from './MealInstructions';
import SwipeableIngredientRow from './SwipeableIngredientRow';
import IngredientSectionRow from '../../components/IngredientSectionRow';
import EditIcon from '../../components/EditIcon';
import IngredientSection from '../../components/IngredientSection';
import type { IngredientSectionFeedback } from '../../hooks/useIngredientSectionSave';
import type { RecipeNutritionEnrichment } from '../../utils/recipeNutrition';
import useMealBookmark from '../../hooks/useMealBookmark';
import { useSheetRenameKeys } from '../../hooks/useSheetRenameKeys';
import { IngredientCollectionContext } from '../../ingredients/IngredientCollectionContext';
import { fromSheet } from '../../utils/mealIngredient';
import { useCalorieBars, useShowsNutrient } from '../../settings';
import { LISTING_QUERY } from '../../utils/breakpoints';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { mealHighlights } from './mealHighlights';
import NutrientIcon from './NutrientIcon';
import { useMicronutrientLookup } from '../../hooks/useMicronutrientLookup';
import { micronutrientTotals } from '../../utils/micronutrientTotals';
import {
    amountOf,
    amountStep,
    servingPortion,
    weightFromAmount,
} from '../../utils/servings';
import StarIconPath from '../../components/StarIcon';
import AddToDiaryIconPaths from '../../components/AddToDiaryIcon';
import { useDailyTargets } from '../../hooks/useDailyTargets';
import { canAddToDiary, useAddToDiary } from '../../journal/useAddToDiary';

type MealResultProps = {
    meal: GenerateMealResponse;
    originalMeal?: GenerateMealResponse;
    onChange: (meal: GenerateMealResponse) => void;
    /* Hide the save action, e.g. on the recipe detail page
       where the meal is already saved. */
    showBookmark?: boolean;
    /**
     * A Share button for the title row (Create's meal): an icon beside the
     * ☆ on phones, an icon and "Share" at the row's end on wide screens.
     */
    share?: (wide: boolean) => ReactNode;
    showWeightControls?: boolean;
    instructionEditor?: InstructionEditor;
    journalControl?: JournalControl;
    showJournalButton?: boolean;
    onNameChange?: (name: string) => void;
    onNameEdit?: () => void;
    nameEditDisabled?: boolean;
    onIngredientsEdit?: () => void;
    onStepsEdit?: () => void;
    /** The form whose header ✕/✓ cancel or save the name. */
    nameFormId?: string;
    ingredientActions?: ReactNode;
    ingredientEditing?: boolean;
    ingredientFeedback?: IngredientSectionFeedback;
    stepsActions?: ReactNode;
    ingredientComposer?: ReactNode;
    /** Replaces the ingredient rows (and composer) entirely, e.g. with
     *  My Diary's list on Recipe Detail. */
    ingredientList?: ReactNode;
    /** A section after the ingredients (Recipe Detail's Seasonings). */
    afterIngredients?: ReactNode;
    onRemoveIngredient?: (index: number) => void;
    showIngredientChevron?: boolean | 'space';
    nutritionLookingUpIndices?: ReadonlySet<number>;
    onIngredientNutritionResolved?: (
        index: number,
        ingredient: IngredientInfo,
    ) => void;
    onNutritionFound?: (enrichments: RecipeNutritionEnrichment[]) => void;
    onSavedRecipesChange?: () => void;
    onAuthRequired?: (action: 'save-meal' | 'my-day') => boolean;
    creating?: boolean;
    /** "card" raises the overview, as on detail and create pages. */
    summaryVariant?: 'band' | 'card';
    showPartialNutrition?: boolean;
    /**
     * Lets ingredient sheets fix the match or numbers ("Doesn’t look
     * right?"), rename from the title and star to My Foods, as on
     * My Diary; fixes change this meal only.
     */
    editableIngredientNutrition?: boolean;
    /** Guests: the sheet's ☆ asks for an account instead of saving. */
    onIngredientStarAuthRequired?: () => boolean;
    /**
     * A batch recipe's servings: the overview and Key Nutrients show one
     * serving, the ingredients the whole batch, and Add to My Diary asks
     * how many were eaten.
     */
    servings?: number;
    /** The recipe's Servings card, above the ingredients. */
    servingsControl?: ReactNode;
    /** A picture before the name (Recipe Detail's photo). */
    photo?: ReactNode;
    /**
     * "listing" lays a wide screen out as an Airbnb listing: a summary
     * line, the totals and the details beside a sticky card with the
     * highlights and Save to My Recipes. Narrower screens keep the usual
     * layout.
     */
    layout?: 'stacked' | 'listing';
    /**
     * A saved recipe's listing (Recipe Detail): one column with no side
     * card (a card holding one button looked out of place); its one action
     * sits at the end of the title row, and the highlights open Key
     * Nutrients instead of following the reader down the ingredients.
     */
    listingVariant?: 'meal' | 'recipe';
};

const detailTabs = [
    { id: 'ingredients', label: 'Ingredients' },
    { id: 'nutrients', label: 'Key Nutrients' },
    { id: 'steps', label: 'Steps' },
] as const;
type DetailTab = (typeof detailTabs)[number]['id'];

export default function MealResult({
    meal,
    originalMeal,
    onChange,
    showBookmark = true,
    share,
    showWeightControls = true,
    instructionEditor,
    journalControl,
    showJournalButton = true,
    onNameChange,
    onNameEdit,
    nameEditDisabled = false,
    onIngredientsEdit,
    onStepsEdit,
    nameFormId,
    ingredientActions,
    ingredientEditing = false,
    ingredientFeedback,
    stepsActions,
    ingredientComposer,
    ingredientList,
    afterIngredients,
    onRemoveIngredient,
    showIngredientChevron = true,
    nutritionLookingUpIndices,
    onIngredientNutritionResolved,
    onNutritionFound,
    onSavedRecipesChange,
    onAuthRequired,
    creating = false,
    summaryVariant = 'band',
    showPartialNutrition = false,
    editableIngredientNutrition = false,
    onIngredientStarAuthRequired,
    servings = 1,
    servingsControl,
    photo,
    layout = 'stacked',
    listingVariant = 'meal',
}: MealResultProps) {
    const ingredientCollection = useContext(IngredientCollectionContext);
    // Profile › Calorie bars, wherever a meal's ingredients are listed.
    const showCalorieBars = useCalorieBars();
    const wide = useMediaQuery(LISTING_QUERY);
    const { targets: dailyTargets } = useDailyTargets();
    const shows = useShowsNutrient();
    const listing = layout === 'listing' && wide;
    const recipeListing = listing && listingVariant === 'recipe';
    // Read-only steps (Meal Maker's, a plan meal's) read as a timeline with
    // times; steps you can edit keep the editor's plain cards.
    const timeline = layout === 'listing' && !onStepsEdit && !instructionEditor;
    const addToDiary = useAddToDiary();
    // Sheet saves resolve after a request; apply them to the latest meal.
    const latestMeal = useRef(meal);
    useLayoutEffect(() => {
        latestMeal.current = meal;
    }, [meal]);

    async function saveSheetNutrition(
        index: number,
        corrected: IngredientInfo,
        saveToUserIngredients: boolean,
        rename = false,
    ) {
        if (saveToUserIngredients) await ingredientCollection?.save(corrected);
        const current = latestMeal.current;
        const original = current.ingredients[index];
        if (!original) return;
        if (rename) renameKeys.renamed(index, original.name, corrected.name);
        onChange({
            ...current,
            ingredients: current.ingredients.map((ingredient, itemIndex) =>
                itemIndex === index
                    ? fromSheet(ingredient, corrected, rename)
                    : ingredient,
            ),
        });
    }

    // One serving of a batch recipe; the whole meal otherwise.
    const servingIngredients = useMemo(
        () => servingPortion(meal.ingredients, 1, servings),
        [meal.ingredients, servings],
    );
    const nutritionIngredients = useMemo(
        () =>
            showPartialNutrition
                ? knownNutritionIngredients(servingIngredients)
                : servingIngredients,
        [servingIngredients, showPartialNutrition],
    );
    const nutrition = useMemo(
        () => totalNutrition(nutritionIngredients),
        [nutritionIngredients],
    );
    const fiber = useMemo(
        () => totalFiber(servingIngredients),
        [servingIngredients],
    );
    const incompleteNutrition = hasUnavailableNutrition(meal.ingredients);
    const partialNutrition =
        showPartialNutrition &&
        incompleteNutrition &&
        nutritionIngredients.length > 0;
    const [activeTab, setActiveTab] = useState<DetailTab>('ingredients');
    const tabBaseId = useId();
    const nameInputRef = useRef<HTMLTextAreaElement>(null);
    const showAllSections =
        instructionEditor?.editing === true && !stepsActions;
    const editingName = Boolean(onNameChange);

    useLayoutEffect(() => {
        const input = nameInputRef.current;
        if (!editingName || !input) return;
        input.focus({ preventScroll: true });
        const end = input.value.length;
        input.setSelectionRange(end, end);
    }, [editingName]);

    // The name field grows with its text, wrapping exactly like the heading.
    useAutoGrowTextarea(nameInputRef, editingName, meal.mealName);

    const macroPercentages = useMemo(
        () => macroPercentagesOf(nutrition),
        [nutrition],
    );

    // Freeze the comparison scale for this meal so editing one weight cannot
    // resize another ingredient's bar. Leave headroom for portion adjustments.
    const [ingredientCalorieScale] = useState(() =>
        calorieScale((originalMeal ?? meal).ingredients),
    );

    const [weightDrafts, setWeightDrafts] = useState<Record<number, string>>(
        {},
    );

    const {
        isBookmarked,
        isSavingMeal,
        bookmarkError,
        bookmarkFeedback,
        closeBookmarkFeedback,
        toggleBookmark,
    } = useMealBookmark(meal, onSavedRecipesChange, () =>
        onAuthRequired?.('save-meal'),
    );
    // The highlights' vitamins and minerals (shared cache with Key Nutrients).
    const highlightsCard = listing && !recipeListing;
    const { data: micronutrientLookups } = useMicronutrientLookup(
        highlightsCard
            ? meal.ingredients.filter(({ weight }) => weight > 0)
            : [],
    );
    const [openSwipeIndex, setOpenSwipeIndex] = useState<number | null>(null);
    const renameKeys = useSheetRenameKeys();

    const [weightsEdited, setWeightsEdited] = useState(false);

    function updateWeight(index: number, weight: number) {
        setWeightsEdited(true);
        const ingredients = meal.ingredients.map(
            (ingredient, ingredientIndex) =>
                ingredientIndex === index
                    ? { ...ingredient, weight }
                    : ingredient,
        );

        onChange({
            ...meal,
            ingredients,
        });
    }

    /** One stepper tap: 5 g, or half a serving of a recipe food. */
    function adjustWeight(index: number, direction: 1 | -1) {
        const ingredient = meal.ingredients[index];

        if (!ingredient) return;

        const newWeight = weightFromAmount(
            ingredient,
            Math.max(
                0,
                amountOf(ingredient) + direction * amountStep(ingredient),
            ),
        );

        // Discard any unfinished draft when using +/-.
        setWeightDrafts((drafts) => {
            const next = { ...drafts };
            delete next[index];
            return next;
        });

        updateWeight(index, newWeight);
    }

    function handleWeightInputChange(index: number, text: string) {
        setWeightsEdited(true);
        setWeightDrafts((drafts) => ({
            ...drafts,
            [index]: text,
        }));

        // An empty string is allowed while editing.
        if (text === '') {
            updateWeight(index, 0);
            return;
        }

        const value = Number(text);
        const ingredient = meal.ingredients[index];

        if (ingredient && Number.isFinite(value) && value >= 0) {
            // Grams, or servings for a recipe food.
            updateWeight(index, weightFromAmount(ingredient, value));
        }
    }

    function handleWeightInputBlur(index: number) {
        const text = weightDrafts[index];

        if (text === '') {
            updateWeight(index, 0);
        }

        setWeightDrafts((drafts) => {
            const next = { ...drafts };
            delete next[index];
            return next;
        });
    }

    function removeIngredientAt(index: number) {
        setOpenSwipeIndex(null);
        renameKeys.reset();
        setWeightDrafts({});
        setWeightsEdited(true);
        if (onRemoveIngredient) onRemoveIngredient(index);
        else
            onChange({
                ...meal,
                ingredients: meal.ingredients.filter(
                    (_, itemIndex) => itemIndex !== index,
                ),
            });
    }

    const hasWeightChanges =
        originalMeal &&
        (weightsEdited ||
            meal.ingredients.length !== originalMeal.ingredients.length ||
            meal.ingredients.some(
                (ingredient, index) =>
                    ingredient.weight !==
                    originalMeal.ingredients[index]?.weight,
            ));

    function resetWeights() {
        if (!originalMeal) return;
        setWeightsEdited(false);
        setWeightDrafts({});

        onChange({
            ...meal,
            ingredients: originalMeal.ingredients.map((ingredient) => ({
                ...ingredient,
            })),
        });
    }

    const highlights =
        highlightsCard && !incompleteNutrition
            ? mealHighlights({
                  calories: nutrition.calories,
                  protein: nutrition.protein,
                  percentages: macroPercentages,
                  fibre: fiber.available ? fiber.grams : undefined,
                  micronutrients: micronutrientTotals(
                      servingIngredients,
                      micronutrientLookups,
                      ingredientCollection?.ingredients,
                  ).totals,
                  targets: dailyTargets,
                  shows,
              })
            : [];
    // Wide screens: the card's one action, as Airbnb's Reserve. It saves to
    // My Recipes (the header's ☆ is left out), and a second tap takes it out.
    const saveButton = listing && showBookmark && (
        <button
            type="button"
            className="meal-result-save-recipe"
            onClick={toggleBookmark}
            aria-busy={isSavingMeal}
            aria-pressed={isBookmarked}
            title={isBookmarked ? 'Remove from My Recipes' : undefined}
        >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <StarIconPath />
            </svg>
            {isBookmarked ? 'Saved to My Recipes' : 'Save to My Recipes'}
        </button>
    );
    // A saved recipe's card action instead: Add to My Diary (a batch asks
    // how many servings first), as Airbnb's Reserve.
    const diaryButton = listing && !showBookmark && showJournalButton && (
        <button
            type="button"
            className="meal-result-save-recipe"
            disabled={!canAddToDiary(meal)}
            onClick={() => {
                if (onAuthRequired?.('my-day')) return;
                void addToDiary.add(meal, servings);
            }}
        >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <AddToDiaryIconPaths />
            </svg>
            Add to My Diary
        </button>
    );
    const highlightList = highlights.length > 0 && (
        <ul className="meal-highlights">
            {highlights.map(({ id, title, detail }) => (
                <li key={id} data-nutrient={id}>
                    <NutrientIcon id={id} />
                    <span>
                        <strong>{title}</strong>
                        {detail}
                    </span>
                </li>
            ))}
        </ul>
    );
    const summaryLine = `${meal.ingredients.length} ${meal.ingredients.length === 1 ? 'ingredient' : 'ingredients'}`;
    const overview = (
        <NutritionOverview
            ariaLabel="Meal nutrition summary"
            className={`meal-result-summary-overview${summaryVariant === 'card' ? ' nutrition-overview-card' : ''}`}
            nutrition={nutrition}
            fiber={{
                ...fiber,
                hasKnown: showPartialNutrition && fiber.hasKnown,
            }}
            percentages={macroPercentages}
            incomplete={
                incompleteNutrition || (creating && !meal.ingredients.length)
            }
            partial={partialNutrition}
            perServing={servings > 1}
            missing={missingNutritionNames(meal.ingredients)}
        />
    );
    const details = (
        <>
            {!showAllSections && (
                <DetailTabs
                    className="meal-result-tabs"
                    tabs={detailTabs}
                    active={activeTab}
                    onChange={setActiveTab}
                    idPrefix={tabBaseId}
                    ariaLabel="Recipe details"
                />
            )}

            <DetailTabPanel
                className="meal-result-panel"
                id="ingredients"
                idPrefix={tabBaseId}
                active={activeTab === 'ingredients'}
                tabbed={!showAllSections}
            >
                {servingsControl}
                <IngredientSection
                    className="meal-ingredients"
                    headerClassName="meal-section-header"
                    editing={ingredientEditing}
                    feedback={ingredientFeedback}
                    actions={
                        <>
                            {ingredientActions ??
                                (onIngredientsEdit && (
                                    <button
                                        type="button"
                                        className="edit-icon-button meal-section-edit-button"
                                        aria-label="Edit ingredients"
                                        title="Edit ingredients"
                                        onClick={onIngredientsEdit}
                                    >
                                        <EditIcon />
                                    </button>
                                ))}

                            {showWeightControls &&
                                hasWeightChanges &&
                                !ingredientActions && (
                                    <button
                                        type="button"
                                        onClick={resetWeights}
                                        className="meal-reset-button"
                                        aria-label={
                                            meal.ingredients.length !==
                                            originalMeal.ingredients.length
                                                ? 'Reset ingredients'
                                                : 'Reset ingredient weights'
                                        }
                                        title={
                                            meal.ingredients.length !==
                                            originalMeal.ingredients.length
                                                ? 'Reset ingredients'
                                                : 'Reset ingredient weights'
                                        }
                                        disabled={!originalMeal}
                                    >
                                        <ResetIcon />
                                    </button>
                                )}
                        </>
                    }
                >
                    {ingredientList ?? (
                        <>
                            <div className="ingredient-list">
                                {meal.ingredients.map((ingredient, index) => (
                                    <SwipeableIngredientRow
                                        key={`${renameKeys.keyName(index, ingredient.name)}-${index}-${showWeightControls}`}
                                        name={ingredient.name}
                                        enabled={
                                            showWeightControls ||
                                            Boolean(onRemoveIngredient)
                                        }
                                        open={openSwipeIndex === index}
                                        onOpen={() => setOpenSwipeIndex(index)}
                                        onClose={() => setOpenSwipeIndex(null)}
                                        onRemove={() =>
                                            removeIngredientAt(index)
                                        }
                                        menuDelete={Boolean(onRemoveIngredient)}
                                    >
                                        <IngredientSectionRow
                                            ingredient={ingredient}
                                            calorieScale={
                                                ingredientCalorieScale
                                            }
                                            showChevron={showIngredientChevron}
                                            nutritionLookingUp={nutritionLookingUpIndices?.has(
                                                index,
                                            )}
                                            onNutritionResolved={
                                                onIngredientNutritionResolved
                                                    ? (resolved) =>
                                                          onIngredientNutritionResolved(
                                                              index,
                                                              resolved,
                                                          )
                                                    : undefined
                                            }
                                            onSaveNutrition={
                                                editableIngredientNutrition
                                                    ? (corrected, save) =>
                                                          saveSheetNutrition(
                                                              index,
                                                              corrected,
                                                              save,
                                                          )
                                                    : undefined
                                            }
                                            onRenameNutrition={
                                                editableIngredientNutrition
                                                    ? (renamed, save) =>
                                                          saveSheetNutrition(
                                                              index,
                                                              renamed,
                                                              save,
                                                              true,
                                                          )
                                                    : undefined
                                            }
                                            onStarAuthRequired={
                                                onIngredientStarAuthRequired
                                            }
                                            weightControls={
                                                showWeightControls
                                                    ? {
                                                          value:
                                                              weightDrafts[
                                                                  index
                                                              ] ??
                                                              String(
                                                                  amountOf(
                                                                      ingredient,
                                                                  ),
                                                              ),
                                                          onChange: (text) =>
                                                              handleWeightInputChange(
                                                                  index,
                                                                  text,
                                                              ),
                                                          onBlur: () =>
                                                              handleWeightInputBlur(
                                                                  index,
                                                              ),
                                                          onDecrease: () =>
                                                              adjustWeight(
                                                                  index,
                                                                  -1,
                                                              ),
                                                          onIncrease: () =>
                                                              adjustWeight(
                                                                  index,
                                                                  1,
                                                              ),
                                                      }
                                                    : undefined
                                            }
                                        />
                                    </SwipeableIngredientRow>
                                ))}
                            </div>
                            {ingredientComposer}
                        </>
                    )}
                </IngredientSection>
                {afterIngredients}
            </DetailTabPanel>

            <DetailTabPanel
                className="meal-result-panel"
                id="nutrients"
                idPrefix={tabBaseId}
                active={activeTab === 'nutrients'}
                tabbed={!showAllSections}
            >
                {(!creating || meal.ingredients.length > 0) && (
                    <div className="meal-nutrition-section">
                        <MealMicronutrients
                            ingredients={servingIngredients}
                            perServing={servings > 1}
                            onNutritionFound={onNutritionFound}
                        />
                    </div>
                )}
            </DetailTabPanel>

            <DetailTabPanel
                className="meal-result-panel"
                id="steps"
                idPrefix={tabBaseId}
                active={activeTab === 'steps'}
                tabbed={!showAllSections}
            >
                <MealInstructions
                    instructions={meal.instructions}
                    stepPhotos={meal.stepPhotos}
                    editor={instructionEditor}
                    onStartEditing={stepsActions ? undefined : onStepsEdit}
                    showTimes={timeline}
                    headerAction={
                        stepsActions ??
                        (onStepsEdit && (
                            <button
                                type="button"
                                className="edit-icon-button meal-section-edit-button"
                                aria-label="Edit steps"
                                title="Edit steps"
                                onClick={onStepsEdit}
                            >
                                <EditIcon />
                            </button>
                        ))
                    }
                />
            </DetailTabPanel>
        </>
    );

    return (
        <section
            className={`meal-result${timeline ? ' meal-result-timeline' : ''}${listing ? ' meal-result-listing' : ''}${recipeListing ? ' meal-result-listing-recipe' : ''}${showCalorieBars ? '' : ' hide-calorie-bars'}`}
        >
            <div className="meal-result-header">
                {photo}
                <div className="meal-result-title-block">
                    {onNameChange ? (
                        <textarea
                            ref={nameInputRef}
                            className="meal-result-name-input"
                            aria-label="Meal name"
                            placeholder="Meal name"
                            rows={1}
                            form={nameFormId}
                            enterKeyHint="done"
                            value={meal.mealName}
                            onChange={(event) =>
                                // A name is one line; pasted breaks become spaces.
                                onNameChange(
                                    event.target.value.replace(
                                        /\s*\n\s*/g,
                                        ' ',
                                    ),
                                )
                            }
                            onKeyDown={(event) => {
                                if (event.nativeEvent.isComposing) return;
                                const form = event.currentTarget.form;
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    form?.requestSubmit();
                                } else if (event.key === 'Escape') {
                                    event.preventDefault();
                                    form?.reset();
                                }
                            }}
                        />
                    ) : onNameEdit ? (
                        <h2>
                            <button
                                type="button"
                                className="meal-result-name-edit-trigger"
                                aria-label={`Edit recipe name, ${meal.mealName}`}
                                disabled={nameEditDisabled}
                                onClick={onNameEdit}
                            >
                                {meal.mealName}
                            </button>
                        </h2>
                    ) : (
                        <h2>{meal.mealName}</h2>
                    )}
                </div>

                {!listing && (showBookmark || showJournalButton || share) && (
                    <div className="meal-result-actions">
                        {share?.(false)}
                        {showBookmark && (
                            <button
                                type="button"
                                className="meal-bookmark-button"
                                onClick={toggleBookmark}
                                aria-busy={isSavingMeal}
                                aria-pressed={isBookmarked}
                                aria-label={
                                    isBookmarked
                                        ? 'Remove this meal from saved'
                                        : 'Save this meal'
                                }
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                    focusable="false"
                                >
                                    <StarIconPath />
                                </svg>
                            </button>
                        )}
                        {showJournalButton && (
                            <LogMealButton
                                meal={meal}
                                servings={servings}
                                control={journalControl}
                                destinationLabel="My Diary"
                                onAuthRequired={() =>
                                    onAuthRequired?.('my-day') ?? false
                                }
                            />
                        )}
                    </div>
                )}
                {listing && !recipeListing && share && (
                    <div className="meal-result-title-action">
                        {share(true)}
                    </div>
                )}
                {recipeListing && (saveButton || diaryButton) && (
                    <div className="meal-result-title-action">
                        {saveButton}
                        {diaryButton}
                    </div>
                )}
            </div>

            {bookmarkError && (
                <p className="meal-bookmark-error" role="alert">
                    {bookmarkError}
                </p>
            )}
            {bookmarkFeedback && (
                <ActionToast
                    message="Saved to My Recipes."
                    placement="floating"
                    colors={successToastColors}
                    onClose={closeBookmarkFeedback}
                />
            )}
            {listing && !recipeListing ? (
                <div className="meal-result-listing-body">
                    <div className="meal-result-listing-main">
                        <p className="meal-result-summary-line">
                            {summaryLine}
                        </p>
                        {overview}
                        {details}
                    </div>
                    <aside
                        className="meal-result-listing-card"
                        aria-label="Highlights"
                    >
                        {highlightList}
                        {saveButton}
                        {diaryButton}
                    </aside>
                    {addToDiary.ui}
                </div>
            ) : (
                <>
                    {overview}
                    {details}
                    {recipeListing && addToDiary.ui}
                </>
            )}
        </section>
    );
}
