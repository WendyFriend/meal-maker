import { revealAboveKeyboard } from './utils/revealAboveKeyboard';
import { isPhone } from './utils/touch';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import type {
    IngredientInfo,
    MealIngredient,
    PhotoSet,
    UserIngredient,
} from '../shared/types/types';
import type { RecipeInput } from './services/recipeService';
import {
    commonQuickAddIngredients,
    commonSearchIngredients,
    findCommonQuickAddIngredient,
} from './meal-generator/components/commonQuickAddIngredients';
import { EVERYDAY_FOODS } from './utils/everydayFoods';
import { findFoods, foodKey, rankByCloseness } from './utils/foodSearch';
import { normalizeIngredientName } from './utils/Ingredient';
import SavedMark from './components/SavedMark';
import {
    knownNutritionIngredients,
    totalFiber,
    totalNutrition,
} from './utils/nutrition';
import NutritionOverview from './meal-generator/components/NutritionOverview';
import { DetailTabPanel, DetailTabs } from './components/DetailTabs';
import MealMicronutrients from './meal-generator/components/MealMicronutrients';
import RecipeServings from './components/RecipeServings';
import type { Recipe, Seasoning } from '../shared/types/recipe';
import { recipeAsFood } from './utils/recipeFood';
import { parseTypedAmount, type TypedAmount } from './utils/pieces';
import {
    formatServings,
    recipeServings,
    servingPortion,
} from './utils/servings';
import MealInstructions from './meal-generator/components/MealInstructions';
import { savedSteps, stepsOf } from './utils/recipeSteps';
import LoadingSpinner from './components/LoadingSpinner';
import { usePrefetchIngredientNutrition } from './hooks/usePrefetchIngredientNutrition';
import { useNutritionLabFoodSearch } from './hooks/useNutritionLabFoodSearch';
import { ingredientDraftFromFoodSearch } from './services/foodSearchService';
import IngredientListEditor, {
    type IngredientListEditorHandle,
} from './components/IngredientListEditor';
import RecipeSeasonings, {
    type RecipeSeasoningsHandle,
} from './components/RecipeSeasonings';
import type { PhotoActions } from './components/PhotoPicker';
import RecipePhotoPicker from './components/RecipePhotoPicker';
import { withNewPhotos } from './services/photoService';
import { useAutoGrowTextarea } from './hooks/useAutoGrowTextarea';
import './CreateRecipe.css';

const commonSuggestions = [
    ...Object.values(commonQuickAddIngredients).flat(),
    ...commonSearchIngredients,
];
type RecipeSearchOption = {
    key: string;
    name: string;
    source?: IngredientInfo;
    /** In My Foods: shows the ★. */
    saved?: boolean;
    /** One of My Recipes, added as one food (one serving). */
    recipe?: boolean;
    /** A common food known only by name. */
    everyday?: boolean;
};

export function RecipeIngredientNameInput({
    value,
    index,
    committed,
    focusInput,
    savedIngredients,
    lookingUp,
    lookupFailed,
    onChange,
    onCommit,
    onOpenSheet,
    enterKeyHint = 'done',
    recipes,
}: {
    value: string;
    index: number;
    committed?: boolean;
    focusInput: (node: HTMLInputElement | null) => void;
    savedIngredients: UserIngredient[];
    lookingUp?: boolean;
    lookupFailed?: boolean;
    onChange: (value: string) => void;
    /**
     * `submitted` is true for Enter or a picked suggestion, not blur.
     * `amount` is what was typed with the name ("2 walnuts", "10g walnuts");
     * `value` is then the name alone.
     */
    onCommit: (
        value: string,
        source?: IngredientInfo,
        submitted?: boolean,
        amount?: TypedAmount,
    ) => void;
    onOpenSheet: () => void;
    enterKeyHint?: 'done' | 'next';
    /**
     * My Recipes to offer as foods (My Diary): a pick adds one serving,
     * e.g. a bread roll from a batch.
     */
    recipes?: Recipe[];
}) {
    const listboxId = useId();
    const [open, setOpen] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    // "2 walnuts" searches for walnuts; the amount goes with the pick.
    const typed = useMemo(() => parseTypedAmount(value), [value]);
    const query = normalizeIngredientName(typed.name);
    const { foods, loading, error } = useNutritionLabFoodSearch(
        typed.name,
        open && !committed,
    );
    // Saved and common ingredients carry their own nutrition.
    const knownLocally =
        savedIngredients.some(
            (item) => normalizeIngredientName(item.name) === query,
        ) || Boolean(findCommonQuickAddIngredient(typed.name));
    usePrefetchIngredientNutrition(
        typed.name,
        open && !committed && !knownLocally,
    );
    // My Foods, curated foods, My Recipes and everyday foods, found at once
    // and with typos forgiven.
    const known = useMemo<RecipeSearchOption[]>(
        () => [
            ...savedIngredients.map((item) => ({
                key: `saved:${item.ingredientId}`,
                name: item.name,
                saved: true,
                source: item,
            })),
            ...commonSuggestions.map((item) => ({
                key: `common:${item.name}`,
                name: item.name,
                source: item,
            })),
            ...(recipes ?? []).flatMap((recipe) => {
                const source = recipeAsFood(recipe);
                if (!source) return [];
                const name = recipe.recipeName;
                const key = `recipe:${recipe.id ?? name}`;
                return [{ key, name, recipe: true, source }];
            }),
            // Only names: their nutrition is looked up once picked.
            ...EVERYDAY_FOODS.map((name) => ({
                key: `everyday:${name}`,
                name,
                everyday: true,
            })),
        ],
        [savedIngredients, recipes],
    );
    const local = useMemo(
        () => findFoods(known, query, ({ name }) => name, 8),
        [known, query],
    );
    const own = new Set(
        local
            .filter(({ everyday }) => !everyday)
            .map(({ name }) => foodKey(name)),
    );
    // Nutrition Lab already matched these for what was typed (word order,
    // plurals, typos), so only drop what is listed already.
    const remote = foods
        .filter(({ name }) => !own.has(foodKey(name)))
        .slice(0, 6)
        .map((food) => ({
            key: `food:${food.fdcId}`,
            name: food.name,
            source: ingredientDraftFromFoodSearch(food),
        }));
    const remoteNames = new Set(remote.map(({ name }) => foodKey(name)));
    const matches: RecipeSearchOption[] = rankByCloseness<RecipeSearchOption>(
        [
            // The database's record of a food comes with its numbers.
            ...local.filter(
                ({ everyday, name }) =>
                    !everyday || !remoteNames.has(foodKey(name)),
            ),
            ...remote,
        ],
        query,
        ({ name }) => name,
        ({ key }) => !key.startsWith('food:'),
    );
    const manualOption: RecipeSearchOption[] =
        query &&
        !matches.some(({ name }) => normalizeIngredientName(name) === query)
            ? [{ key: 'manual', name: typed.name }]
            : [];
    const options = [...manualOption, ...matches];
    const visible = open && query.length > 0 && options.length > 0;
    const activeIndex =
        highlightedIndex >= 0 && highlightedIndex < options.length
            ? highlightedIndex
            : manualOption.length
              ? 0
              : options.findIndex(
                    (option) => normalizeIngredientName(option.name) === query,
                );

    const amountTag = typed.amount
        ? 'grams' in typed.amount
            ? `${Number(typed.amount.grams.toFixed(1))} g`
            : `${formatServings(typed.amount.pieces)} pc`
        : undefined;

    function choose(name: string, source?: IngredientInfo) {
        onCommit(name, source, true, typed.amount);
        setOpen(false);
        setHighlightedIndex(-1);
    }

    if (committed) {
        return (
            <div className="create-recipe-row-main">
                <button
                    type="button"
                    className="create-recipe-row-name"
                    onClick={onOpenSheet}
                    aria-label={`View ${value} nutrition${lookupFailed ? ', nutrition unavailable' : ''}`}
                >
                    <span>{value}</span>
                    <span
                        className="create-recipe-row-chevron"
                        aria-hidden="true"
                    />
                </button>
                {lookingUp && <small role="status">Finding nutrition…</small>}
            </div>
        );
    }

    return (
        <div className="create-recipe-row-main">
            <input
                ref={focusInput}
                type="text"
                role="combobox"
                aria-label={`Ingredient ${index + 1}`}
                aria-autocomplete="list"
                aria-expanded={visible}
                aria-controls={visible ? listboxId : undefined}
                aria-activedescendant={
                    visible && activeIndex >= 0
                        ? `${listboxId}-${activeIndex}`
                        : undefined
                }
                placeholder="Ingredient name"
                enterKeyHint={enterKeyHint}
                value={value}
                onChange={(event) => {
                    onChange(event.target.value);
                    setOpen(true);
                    setHighlightedIndex(-1);
                }}
                onFocus={(event) => {
                    setOpen(true);
                    // Keep the field and its suggestions above the keyboard:
                    // on phones, glide it up under the header (as on Meal
                    // Maker) so the results get all the room above the keys.
                    revealAboveKeyboard(
                        event.currentTarget,
                        undefined,
                        isPhone() ? 'top' : 'nearest',
                    );
                }}
                onBlur={() => {
                    setOpen(false);
                    if (typed.name)
                        onCommit(typed.name, undefined, false, typed.amount);
                }}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                        setOpen(false);
                        setHighlightedIndex(-1);
                    } else if (visible && event.key === 'ArrowDown') {
                        event.preventDefault();
                        setHighlightedIndex(
                            Math.min(activeIndex + 1, options.length - 1),
                        );
                    } else if (visible && event.key === 'ArrowUp') {
                        event.preventDefault();
                        setHighlightedIndex(Math.max(activeIndex - 1, -1));
                    } else if (event.key === 'Enter') {
                        event.preventDefault();
                        const option =
                            visible && activeIndex >= 0
                                ? options[activeIndex]
                                : undefined;
                        choose(option?.name ?? typed.name, option?.source);
                    }
                }}
            />
            {lookingUp && <small role="status">Finding nutrition…</small>}
            {visible && (
                <div
                    className="ingredient-suggestions create-recipe-suggestions"
                    id={listboxId}
                    role="listbox"
                >
                    {options.map((option, optionIndex) => (
                        <button
                            key={option.key}
                            id={`${listboxId}-${optionIndex}`}
                            type="button"
                            role="option"
                            aria-label={
                                option.key === 'manual'
                                    ? `Enter ${option.name} manually`
                                    : `${option.name}${option.saved ? ', saved' : ''}${option.recipe ? ', recipe' : ''}`
                            }
                            aria-selected={activeIndex === optionIndex}
                            className={`ingredient-suggestion create-recipe-suggestion${
                                option.key === 'manual'
                                    ? ' create-recipe-suggestion-manual'
                                    : ''
                            }`}
                            onPointerDown={(event) => event.preventDefault()}
                            onClick={() => choose(option.name, option.source)}
                        >
                            <span>
                                {option.key === 'manual'
                                    ? `+ ${option.name}`
                                    : option.name}
                            </span>
                            {option.saved && <SavedMark trailing />}
                            {option.recipe && (
                                <span
                                    className="create-recipe-suggestion-tag"
                                    aria-hidden="true"
                                >
                                    Recipe
                                </span>
                            )}
                            {amountTag && optionIndex === activeIndex && (
                                // What Enter (or this pick) adds.
                                <span
                                    className="create-recipe-suggestion-tag"
                                    aria-hidden="true"
                                >
                                    {amountTag}
                                </span>
                            )}
                            {option.key === 'manual' && (
                                <span
                                    className="create-recipe-enter-hint"
                                    aria-hidden="true"
                                >
                                    ↵
                                </span>
                            )}
                        </button>
                    ))}
                    {loading && (
                        <div
                            className="create-recipe-search-status"
                            role="status"
                            aria-label="Searching ingredients"
                        >
                            <LoadingSpinner size="small" />
                        </div>
                    )}
                    {error && (
                        <div
                            className="create-recipe-search-status create-recipe-search-error"
                            role="status"
                        >
                            Nutrition Lab is unavailable. You can enter this
                            ingredient manually.
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

const recipeTabs = [
    { id: 'ingredients', label: 'Ingredients' },
    { id: 'nutrients', label: 'Key Nutrients' },
    { id: 'steps', label: 'Steps' },
] as const;
// Plan meals keep ingredients only, so Add Meal has no Steps.
type CreateTab = (typeof recipeTabs)[number]['id'];

export default function CreateRecipe({
    savedIngredients,
    onSave,
    initialRecipe,
    formId = 'create-recipe-form',
    onCancel,
}: {
    savedIngredients: UserIngredient[];
    onSave: (recipe: RecipeInput) => Promise<void>;
    initialRecipe?: RecipeInput;
    formId?: string;
    onCancel?: () => void;
}) {
    const [name, setName] = useState(initialRecipe?.recipeName ?? '');
    const nameField = useRef<HTMLTextAreaElement>(null);
    useAutoGrowTextarea(nameField, true, name);
    // Photos upload as they are picked and are saved with the recipe.
    const [photos, setPhotos] = useState<PhotoSet>(() => ({
        photoUrl: initialRecipe?.photoUrl,
        photoUrls: initialRecipe?.photoUrls,
        photoCaptions: initialRecipe?.photoCaptions,
    }));
    const [uploadingPhotos, setUploadingPhotos] = useState(0);
    const photoActions: PhotoActions = {
        add: async (picked) => {
            setUploadingPhotos((count) => count + 1);
            try {
                setPhotos(await withNewPhotos(photos, picked));
            } finally {
                setUploadingPhotos((count) => count - 1);
            }
        },
        change: async (next) => setPhotos(next),
    };
    const [ingredients, setIngredients] = useState<MealIngredient[]>(
        () => initialRecipe?.ingredients ?? [],
    );
    const listEditor = useRef<IngredientListEditorHandle>(null);
    const [seasonings, setSeasonings] = useState<Seasoning[]>(
        () => initialRecipe?.seasonings ?? [],
    );
    const seasoningsField = useRef<RecipeSeasoningsHandle>(null);
    const [servings, setServings] = useState(() =>
        recipeServings(initialRecipe?.servings),
    );
    const [steps, setSteps] = useState(() =>
        stepsOf(initialRecipe?.instructions ?? [], initialRecipe?.stepPhotos),
    );
    const [uploadingStepPhotos, setUploadingStepPhotos] = useState(false);
    const [activeTab, setActiveTab] = useState<CreateTab>('ingredients');
    const [error, setError] = useState<string>();
    const [saving, setSaving] = useState(false);
    const tabIdPrefix =
        formId === 'create-recipe-form' ? 'create-recipe' : formId;
    // The overview and Key Nutrients show one serving of the batch.
    const servingIngredients = useMemo(
        () => servingPortion(ingredients, 1, servings),
        [ingredients, servings],
    );
    // Totals count the foods whose nutrition is known (others are still
    // being looked up, or have none).
    const knownIngredients = useMemo(
        () => knownNutritionIngredients(servingIngredients),
        [servingIngredients],
    );
    const nutrition = useMemo(
        () => totalNutrition(knownIngredients),
        [knownIngredients],
    );
    const fiber = useMemo(
        () => totalFiber(knownIngredients),
        [knownIngredients],
    );
    const macroCalories = {
        carbohydrate: nutrition.carbohydrate * 4,
        protein: nutrition.protein * 4,
        fat: nutrition.fat * 9,
    };
    const macroTotal = Object.values(macroCalories).reduce(
        (sum, value) => sum + value,
        0,
    );
    const percentages = {
        carbohydrate: macroTotal
            ? (macroCalories.carbohydrate / macroTotal) * 100
            : 0,
        protein: macroTotal ? (macroCalories.protein / macroTotal) * 100 : 0,
        fat: macroTotal ? (macroCalories.fat / macroTotal) * 100 : 0,
    };

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (saving) return;
        if (!name.trim()) {
            setError('Enter a recipe name.');
            return;
        }
        if (uploadingPhotos) {
            setError('A photo is still uploading. Try again in a moment.');
            return;
        }
        if (uploadingStepPhotos) {
            setActiveTab('steps');
            setError('A photo is still uploading. Try again in a moment.');
            return;
        }
        setSaving(true);
        setError(undefined);
        // A name still in its field counts, and lookups under way finish.
        const saved = (await listEditor.current?.settle()) ?? ingredients;
        const savedSeasonings = seasoningsField.current?.settle() ?? seasonings;
        if (!saved.length) {
            setActiveTab('ingredients');
            setError('Add at least one ingredient.');
            setSaving(false);
            return;
        }
        try {
            await onSave({
                recipeName: name.trim(),
                ingredients: saved,
                ...photos,
                ...(savedSeasonings.length && { seasonings: savedSeasonings }),
                ...savedSteps(steps),
                // Notes are no longer shown; any a copied recipe had stay.
                ...(initialRecipe?.notes && { notes: initialRecipe.notes }),
                servings,
            });
        } catch {
            setError('Could not save your recipe. Please try again.');
            setSaving(false);
        }
    }

    return (
        <form
            id={formId}
            className="create-recipe"
            onSubmit={save}
            onReset={(event) => {
                event.preventDefault();
                if (!saving) onCancel?.();
            }}
            aria-busy={saving}
        >
            <fieldset disabled={saving} className="create-recipe-fields">
                {/* As on Recipe Detail: the photo tile (a hero once there is a
                    photo), then the name in the heading's own type, marked
                    only by an underline. */}
                <div className="meal-result-header create-recipe-header">
                    <RecipePhotoPicker
                        photos={photos}
                        actions={photoActions}
                        disabled={saving}
                    />
                    <div className="meal-result-title-block">
                        <textarea
                            ref={nameField}
                            className="meal-result-name-input"
                            aria-label="Recipe name"
                            placeholder="Recipe name"
                            rows={1}
                            enterKeyHint="next"
                            value={name}
                            onChange={(event) => {
                                // A name is one line; pasted breaks become spaces.
                                setName(
                                    event.target.value.replace(
                                        /\s*\n\s*/g,
                                        ' ',
                                    ),
                                );
                                setError(undefined);
                            }}
                            onKeyDown={(event) => {
                                if (event.nativeEvent.isComposing) return;
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    event.currentTarget.blur();
                                }
                            }}
                        />
                    </div>
                </div>

                {/* Same order as Recipe Detail: overview, then tabs. */}
                <NutritionOverview
                    className="create-recipe-overview nutrition-overview-card"
                    nutrition={nutrition}
                    fiber={
                        ingredients.length
                            ? fiber
                            : { ...fiber, available: true, hasKnown: true }
                    }
                    percentages={percentages}
                    perServing={servings > 1}
                    empty={!ingredients.length}
                />

                <DetailTabs
                    className="create-recipe-tabs"
                    tabs={recipeTabs}
                    active={activeTab}
                    onChange={setActiveTab}
                    idPrefix={tabIdPrefix}
                    ariaLabel="Recipe details"
                />

                {error && (
                    <p className="create-recipe-error" role="alert">
                        {error}
                    </p>
                )}

                <DetailTabPanel
                    id="ingredients"
                    idPrefix={tabIdPrefix}
                    active={activeTab === 'ingredients'}
                >
                    <RecipeServings
                        servings={servings}
                        onChange={setServings}
                    />
                    <section
                        className="create-recipe-ingredients"
                        aria-labelledby="create-recipe-ingredients-heading"
                    >
                        <h2 id="create-recipe-ingredients-heading">
                            Ingredients
                        </h2>
                        <IngredientListEditor
                            ref={listEditor}
                            ingredients={ingredients}
                            onChange={(update) => {
                                setIngredients(update);
                                setError(undefined);
                            }}
                            savedIngredients={savedIngredients}
                            disabled={saving}
                        />
                    </section>
                    <RecipeSeasonings
                        ref={seasoningsField}
                        seasonings={seasonings}
                        editing
                        disabled={saving}
                        onChange={setSeasonings}
                    />
                </DetailTabPanel>

                <DetailTabPanel
                    id="nutrients"
                    idPrefix={tabIdPrefix}
                    active={activeTab === 'nutrients'}
                    className="create-recipe-nutrients-panel"
                >
                    {ingredients.length ? (
                        <MealMicronutrients
                            ingredients={servingIngredients}
                            perServing={servings > 1}
                        />
                    ) : (
                        <p className="create-recipe-nutrients-empty">
                            Add an ingredient to see its key nutrients.
                        </p>
                    )}
                </DetailTabPanel>

                <DetailTabPanel
                    id="steps"
                    idPrefix={tabIdPrefix}
                    active={activeTab === 'steps'}
                    className="create-recipe-steps-panel"
                >
                    <MealInstructions
                        instructions={steps.map(({ text }) => text)}
                        stepPhotos={steps.map(({ photos }) => photos)}
                        editor={{
                            editing: true,
                            onChange: (update) => {
                                setSteps(update);
                                setError(undefined);
                            },
                            onUploadingChange: setUploadingStepPhotos,
                            disabled: saving,
                        }}
                    />
                </DetailTabPanel>
            </fieldset>
        </form>
    );
}
