import {
    useContext,
    useEffect,
    useId,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { IngredientCollectionContext } from '../../ingredients/IngredientCollectionContext';
import IngredientThumbnail from './IngredientThumbnail';
import LoadingSpinner from '../../components/LoadingSpinner';
import IngredientNutritionDetails from './IngredientNutritionDetails';
import NutritionOverview from './NutritionOverview';
import { macroPercentagesOf } from '../../utils/nutrition';
import './IngredientNutritionContent.css';
import type { MicronutrientEditor } from './MicronutrientList';
import './NutritionOverview.css';

import type {
    IngredientInfo,
    MealIngredient,
} from '../../../shared/types/types';
import type { NutritionFieldId } from './NutritionField';
import { useMicronutrientLookup } from '../../hooks/useMicronutrientLookup';
import { useShowsNutrient } from '../../settings';
import { sameFat } from '../../utils/fatKinds';
import { micronutrientLookupKey } from '../../services/micronutrientService';
import {
    mergeIngredientNutrition,
    needsMacroNutrition,
} from '../../utils/Ingredient';

export type IngredientNutritionEditor = {
    /** With onNameChange, the name is editable; otherwise it stays a title. */
    name?: string;
    onNameChange?: (name: string) => void;
    showRequiredMarkers?: boolean;
    micronutrients?: MicronutrientEditor;
    values: Record<NutritionFieldId, string>;
    onValueChange: (field: NutritionFieldId, value: string) => void;
    disabled?: boolean;
};

type IngredientNutritionContentProps = {
    ingredient: IngredientInfo & {
        weight?: number;
        thumbnailSource?: MealIngredient['thumbnailSource'];
    };
    onClose?: () => void;
    titleId?: string;
    headingLevel?: 'h1' | 'h4';
    headerAction?: ReactNode;
    variant?: 'page' | 'sheet';
    editor?: IngredientNutritionEditor;
    onNutritionResolved?: (ingredient: IngredientInfo) => void;
    /** Shown beside the title, e.g. a small "Doesn't look right?" icon. */
    titleAccessory?: ReactNode;
    /** Shown under the title. */
    titleFooter?: ReactNode;
    /** Makes the title tappable (e.g. to rename the ingredient). */
    onTitleClick?: () => void;
    titleClickLabel?: string;
    /** Replaces the title while it is being edited. */
    titleEditor?: ReactNode;
    /** Replaces the header picture (e.g. a saved food's PhotoPicker). */
    picture?: ReactNode;
    /**
     * Shown over the nutrition in its place (for example while a label is
     * read, or why it couldn't be), so no number can be edited meanwhile.
     */
    nutritionCover?: ReactNode;
    /** Shown at the end of the vitamins and minerals section. */
    detailsFooter?: ReactNode;
    /**
     * Grams in one serving (a recipe food): the facts add a Per serving
     * column and vitamins show one serving, so the numbers read as eaten.
     */
    servingWeight?: number;
    /**
     * A food's own page: the totals as Recipe Detail's overview card (kcal
     * and grams) instead of the macro energy line, so the two pages read
     * alike. Sheets keep the line.
     */
    overview?: boolean;
};

const nutrients = [
    { key: 'fatPer100g', label: 'Total fat' },
    // Choosable rows can be hidden (Profile › Nutrients shown).
    {
        key: 'saturatedFatPer100g',
        label: 'Saturated fat',
        inset: true,
        choosable: true,
    },
    // Only looked up (never typed or scanned), so shown as they are.
    {
        key: 'monounsaturatedFatPer100g',
        label: 'Monounsaturated fat',
        inset: true,
        choosable: true,
        lookedUp: true,
    },
    {
        key: 'polyunsaturatedFatPer100g',
        label: 'Polyunsaturated fat',
        inset: true,
        choosable: true,
        lookedUp: true,
    },
    { key: 'carbohydratePer100g', label: 'Carbohydrate' },
    {
        key: 'sugarPer100g',
        label: 'Total sugars',
        inset: true,
        choosable: true,
    },
    { key: 'fiberPer100g', label: 'Dietary fiber', inset: true },
    { key: 'proteinPer100g', label: 'Protein' },
] as const;

function NutritionAmount({
    value,
    unit = 'g',
    unavailable = 'N/A',
}: {
    value: number | undefined;
    unit?: 'g' | 'kcal';
    unavailable?: string;
}) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        return (
            <span
                className="nutrition-facts-unavailable"
                aria-label="Not available"
            >
                {unavailable}
            </span>
        );
    }
    const amount = value;
    return (
        <>
            {unit === 'kcal' ? Math.round(amount) : amount.toFixed(1)}
            <span className="nutrition-facts-unit"> {unit}</span>
        </>
    );
}

export default function IngredientNutritionContent({
    ingredient,
    onClose,
    titleId,
    headingLevel = 'h4',
    headerAction,
    variant = 'page',
    editor,
    onNutritionResolved,
    titleAccessory,
    titleFooter,
    onTitleClick,
    titleClickLabel,
    titleEditor,
    picture,
    nutritionCover,
    detailsFooter,
    servingWeight,
    overview = false,
}: IngredientNutritionContentProps) {
    const lookupState = useMicronutrientLookup([ingredient], {
        // A recipe food is not a database food: never look one up for it.
        includeFoodSource:
            ingredient.thumbnailSource === undefined && !servingWeight,
        // The fat kinds come only from a lookup, except where none is
        // wanted: a recipe food, or one whose missing values are marked
        // unavailable (unmatched, a label, a picked food).
        includeFats:
            !servingWeight && !ingredient.unavailableMicronutrients?.length,
    });
    const lookup = lookupState.data[micronutrientLookupKey(ingredient.name)];
    const resolvedIngredient = lookup
        ? mergeIngredientNutrition(ingredient, lookup)
        : ingredient;
    // The fat kinds come only from the database food the name looks up
    // (kept on the food once resolved), so a lookup's count only when its
    // total fat is this food's (a label, a food of one's own or corrected
    // numbers may differ). A recipe food (servings) has none.
    const fatKinds = servingWeight
        ? undefined
        : lookup && sameFat(ingredient.fatPer100g, lookup.fatPer100g)
          ? lookup
          : ingredient;
    // A food the person made in My Foods is its own food: its name stays
    // the title, never the database food its name happens to match
    // ("Black rice" is not "Rice, brown, long-grain"). Foods picked from the
    // database carry a nutrition source and keep its name.
    const savedFoods = useContext(IngredientCollectionContext)?.ingredients;
    const key = ingredient.name.trim().toLowerCase();
    const ownFood =
        !ingredient.resolvedName &&
        !ingredient.nutritionSource &&
        (('ingredientId' in ingredient && Boolean(ingredient.ingredientId)) ||
            Boolean(
                savedFoods?.some(
                    (saved) =>
                        !saved.nutritionSource &&
                        saved.name.trim().toLowerCase() === key,
                ),
            ));
    const nutritionName = ownFood
        ? ingredient.name
        : (resolvedIngredient.resolvedName ?? lookup?.name ?? ingredient.name);
    const source = resolvedIngredient.nutritionSource;
    const needsNutritionLookup = needsMacroNutrition(ingredient);
    // Without any numbers, why leads; otherwise it is by the vitamins.
    const lookupProblem =
        needsNutritionLookup && !lookup && !editor
            ? lookupState.unmatched.length > 0
                ? 'no-match'
                : lookupState.failed.length > 0
                  ? 'failed'
                  : undefined
            : undefined;
    const onNutritionResolvedRef = useRef(onNutritionResolved);
    const notifiedLookupRef = useRef<IngredientInfo | undefined>(undefined);
    useEffect(() => {
        onNutritionResolvedRef.current = onNutritionResolved;
    }, [onNutritionResolved]);
    useEffect(() => {
        if (!lookup || notifiedLookupRef.current === lookup) return;
        notifiedLookupRef.current = lookup;
        const resolved = mergeIngredientNutrition(ingredient, lookup);
        if (!sameFat(ingredient.fatPer100g, lookup.fatPer100g)) {
            // Another food's fat kinds aren't this one's.
            delete resolved.monounsaturatedFatPer100g;
            delete resolved.polyunsaturatedFatPer100g;
        }
        onNutritionResolvedRef.current?.(resolved);
    }, [ingredient, lookup]);
    const generatedId = useId();
    const nameId = titleId ?? generatedId;
    const Heading = headingLevel;
    const tooltipId = useId();
    const shows = useShowsNutrient();
    const [hoveredMacro, setHoveredMacro] = useState<string | null>(null);
    const [focusedMacro, setFocusedMacro] = useState<string | null>(null);
    const activeKey = hoveredMacro ?? focusedMacro;
    const macroEnergy = [
        {
            key: 'carbs',
            label: 'Carbs',
            color: '#7f9fbd',
            calories:
                Number(
                    editor?.values.carbohydratePer100g ??
                        resolvedIngredient.carbohydratePer100g,
                ) * 4,
        },
        {
            key: 'protein',
            label: 'Protein',
            color: '#f4796c',
            calories:
                Number(
                    editor?.values.proteinPer100g ??
                        resolvedIngredient.proteinPer100g,
                ) * 4,
        },
        {
            key: 'fat',
            label: 'Fat',
            color: '#d4a85f',
            calories:
                Number(
                    editor?.values.fatPer100g ?? resolvedIngredient.fatPer100g,
                ) * 9,
        },
    ];
    // The page's overview: one serving for a food added by servings, else
    // 100 g; a new food's empty form shows a quiet zero, as Create Recipe.
    const amountOf = (field: NutritionFieldId) => {
        const value = editor ? editor.values[field] : resolvedIngredient[field];
        return value === '' || value === undefined || value === null
            ? NaN
            : Number(value);
    };
    const overviewScale = servingWeight ? servingWeight / 100 : 1;
    const overviewTotals = {
        calories: amountOf('caloriesPer100g') * overviewScale,
        carbohydrate: amountOf('carbohydratePer100g') * overviewScale,
        protein: amountOf('proteinPer100g') * overviewScale,
        fat: amountOf('fatPer100g') * overviewScale,
    };
    const overviewFiber = amountOf('fiberPer100g') * overviewScale;
    const overviewBlank =
        Boolean(editor) &&
        Object.values(overviewTotals).every((value) => Number.isNaN(value));
    const overviewKnown = Object.values(overviewTotals).every(Number.isFinite);
    const hasMacroData = macroEnergy.every(
        ({ calories }) => Number.isFinite(calories) && calories >= 0,
    );
    const macroTotal = hasMacroData
        ? macroEnergy.reduce((sum, { calories }) => sum + calories, 0)
        : 0;
    const breakdown = macroEnergy.map((macro) => {
        const barPercentage =
            macroTotal > 0 ? (macro.calories / macroTotal) * 100 : 0;
        return {
            ...macro,
            barPercentage,
            percentage: Math.floor(barPercentage),
        };
    });
    if (macroTotal > 0) {
        // Allocate rounding differences to the largest fractional shares so
        // the displayed whole-number percentages always total 100.
        const remainder =
            100 - breakdown.reduce((sum, macro) => sum + macro.percentage, 0);
        const ranked = [...breakdown].sort(
            (a, b) =>
                b.barPercentage -
                b.percentage -
                (a.barPercentage - a.percentage),
        );
        for (const macro of ranked.slice(0, remainder)) macro.percentage += 1;
    }
    const activeIndex = breakdown.findIndex(({ key }) => key === activeKey);
    const activeMacro = breakdown[activeIndex];
    const tooltipCenter = activeMacro
        ? breakdown
              .slice(0, activeIndex)
              .reduce((sum, macro) => sum + macro.barPercentage, 0) +
          activeMacro.barPercentage / 2
        : 50;

    function nutritionValue(
        field: NutritionFieldId,
        label: string,
        unit: 'g' | 'kcal' = 'g',
    ) {
        if (!editor)
            return (
                <NutritionAmount
                    value={resolvedIngredient[field]}
                    unit={unit}
                    unavailable={variant === 'sheet' ? '—' : 'N/A'}
                />
            );
        const required = [
            'caloriesPer100g',
            'proteinPer100g',
            'carbohydratePer100g',
            'fatPer100g',
        ].includes(field);
        return (
            <span className="ingredient-inline-value">
                <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    required={required}
                    aria-label={`${label} per 100 grams`}
                    value={editor.values[field]}
                    disabled={editor.disabled}
                    onChange={(event) =>
                        editor.onValueChange(field, event.target.value)
                    }
                />
                <span className="nutrition-facts-unit">{unit}</span>
            </span>
        );
    }

    /** One serving's amount, live from the form while numbers are fixed. */
    function servingValue(field: NutritionFieldId, unit: 'g' | 'kcal' = 'g') {
        const text = editor?.values[field];
        const per100g =
            text === undefined
                ? resolvedIngredient[field]
                : text.trim() === ''
                  ? undefined
                  : Number(text);
        return (
            <NutritionAmount
                value={
                    typeof per100g === 'number' && servingWeight
                        ? (per100g * servingWeight) / 100
                        : undefined
                }
                unit={unit}
                unavailable={variant === 'sheet' ? '—' : 'N/A'}
            />
        );
    }
    const servingGrams = servingWeight
        ? `${Number(servingWeight.toFixed(1))} g`
        : '';

    // Without onNameChange (the sheet), the matched food's name stays a title.
    // As Create Recipe's name: the title itself becomes an underlined field
    // in the same type, with no label or box.
    const titleHeading = editor?.onNameChange ? (
        <input
            id={nameId}
            className="ingredient-nutrition-name ingredient-inline-name"
            aria-label="Food name"
            placeholder="Food name"
            value={editor.name ?? ''}
            onChange={(event) => editor.onNameChange?.(event.target.value)}
            required
            disabled={editor.disabled}
        />
    ) : (
        <Heading className="ingredient-nutrition-name" id={nameId}>
            {onTitleClick ? (
                // An inline span, not a button, so a long name wraps like
                // the title and the ? stays on its last line.
                <span
                    role="button"
                    tabIndex={0}
                    className="ingredient-nutrition-name-button"
                    aria-label={titleClickLabel}
                    onClick={onTitleClick}
                    onKeyDown={(event) => {
                        if (event.key !== 'Enter' && event.key !== ' ') return;
                        event.preventDefault();
                        onTitleClick();
                    }}
                >
                    {nutritionName}
                </span>
            ) : (
                nutritionName
            )}
        </Heading>
    );

    return (
        <div
            className={`ingredient-nutrition-content${variant === 'sheet' ? ' ingredient-nutrition-content-sheet' : ''}`}
        >
            <header className="ingredient-nutrition-header">
                {picture ?? (
                    <IngredientThumbnail
                        name={ingredient.name}
                        fdcId={source?.fdcId}
                        generic={servingWeight !== undefined}
                        photoUrl={ingredient.photoUrl}
                    />
                )}
                <div className="ingredient-nutrition-title">
                    {titleEditor ? (
                        titleEditor
                    ) : titleAccessory ? (
                        <div className="ingredient-nutrition-name-row">
                            {titleHeading}
                            {/* A word joiner keeps the action on the
                                title's last line. */}
                            {'\u2060'}
                            {titleAccessory}
                        </div>
                    ) : (
                        titleHeading
                    )}
                    {titleFooter}
                </div>
                {headerAction}
                {onClose && (
                    <button
                        type="button"
                        className="ingredient-nutrition-close"
                        onClick={onClose}
                        aria-label="Close nutrition facts"
                    >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="m6 6 12 12M18 6 6 18" />
                        </svg>
                    </button>
                )}
            </header>

            {lookupState.loading && needsNutritionLookup ? (
                <div
                    className="ingredient-nutrition-lookup"
                    role="status"
                    aria-live="polite"
                >
                    <LoadingSpinner size="small" />
                    <span>Looking up {ingredient.name}…</span>
                </div>
            ) : (
                // While loading, the numbers hide under a spinner but keep
                // their space, so the sheet never jumps; they fade back in.
                <div
                    className="ingredient-nutrition-body"
                    data-covered={nutritionCover ? true : undefined}
                >
                    {lookupProblem && !nutritionCover && (
                        <p
                            className="ingredient-nutrition-problem"
                            role="status"
                        >
                            {lookupProblem === 'no-match' ? (
                                'No matching food found.'
                            ) : (
                                <>
                                    Nutrition unavailable right now.{' '}
                                    <button
                                        type="button"
                                        className="nutrition-retry-button"
                                        onClick={lookupState.retry}
                                    >
                                        Try again
                                    </button>
                                </>
                            )}
                        </p>
                    )}
                    {nutritionCover && (
                        <div className="ingredient-nutrition-cover">
                            {nutritionCover}
                        </div>
                    )}
                    <div
                        className="ingredient-nutrition-numbers"
                        inert={Boolean(nutritionCover)}
                        aria-hidden={nutritionCover ? true : undefined}
                    >
                        <section
                            className="nutrition-facts"
                            aria-label="Nutrition facts"
                        >
                            {overview ? (
                                <NutritionOverview
                                    className={`nutrition-overview-card ingredient-nutrition-overview${overviewBlank ? ' nutrition-overview-quiet' : ''}`}
                                    nutrition={
                                        overviewBlank
                                            ? {
                                                  calories: 0,
                                                  carbohydrate: 0,
                                                  protein: 0,
                                                  fat: 0,
                                              }
                                            : overviewTotals
                                    }
                                    fiber={{
                                        grams: Number.isFinite(overviewFiber)
                                            ? overviewFiber
                                            : 0,
                                        available:
                                            overviewBlank ||
                                            Number.isFinite(overviewFiber),
                                        hasKnown:
                                            overviewBlank ||
                                            Number.isFinite(overviewFiber),
                                        incomplete: false,
                                    }}
                                    percentages={
                                        overviewKnown
                                            ? macroPercentagesOf(overviewTotals)
                                            : {
                                                  carbohydrate: 0,
                                                  protein: 0,
                                                  fat: 0,
                                              }
                                    }
                                    incomplete={
                                        !overviewBlank && !overviewKnown
                                    }
                                    perServing={Boolean(servingWeight)}
                                    unitLabel={
                                        servingWeight
                                            ? undefined
                                            : 'kcal per 100 g'
                                    }
                                    showPartialInfo={false}
                                />
                            ) : (
                                <section
                                    className="ingredient-macro-breakdown"
                                    aria-label="Macro energy breakdown"
                                    onPointerLeave={() => setHoveredMacro(null)}
                                    onBlur={(event) => {
                                        if (
                                            !event.currentTarget.contains(
                                                event.relatedTarget,
                                            )
                                        )
                                            setFocusedMacro(null);
                                    }}
                                    onKeyDown={(event) => {
                                        if (
                                            event.key === 'Escape' &&
                                            activeKey !== null
                                        ) {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            setHoveredMacro(null);
                                            setFocusedMacro(null);
                                        }
                                    }}
                                >
                                    <ul className="ingredient-macro-legend">
                                        {breakdown.map(
                                            ({
                                                key,
                                                label,
                                                color,
                                                percentage,
                                            }) => (
                                                <li
                                                    key={key}
                                                    data-macro={key}
                                                    data-active={
                                                        activeKey === key
                                                    }
                                                >
                                                    <span
                                                        className="ingredient-macro-dot"
                                                        style={{
                                                            background: color,
                                                        }}
                                                        aria-hidden="true"
                                                    />
                                                    <span>{label}</span>
                                                    <strong>
                                                        {macroTotal > 0
                                                            ? `${percentage}%`
                                                            : '—'}
                                                    </strong>
                                                </li>
                                            ),
                                        )}
                                    </ul>
                                    <div className="nutrition-overview-chart">
                                        {activeMacro && (
                                            <div
                                                className="nutrition-overview-tooltip"
                                                id={tooltipId}
                                                role="tooltip"
                                                style={{
                                                    left: `clamp(80px, ${tooltipCenter}%, calc(100% - 80px))`,
                                                }}
                                            >
                                                <strong>
                                                    {activeMacro.label}
                                                </strong>
                                                <span>
                                                    {activeMacro.percentage}% of
                                                    macro energy
                                                </span>
                                            </div>
                                        )}
                                        <div
                                            className="ingredient-macro-bar nutrition-overview-bar"
                                            data-has-active={activeKey !== null}
                                            role="group"
                                            aria-label={
                                                macroTotal > 0
                                                    ? breakdown
                                                          .map(
                                                              ({
                                                                  label,
                                                                  percentage,
                                                              }) =>
                                                                  `${label}: ${percentage}% of macro energy`,
                                                          )
                                                          .join(', ')
                                                    : 'No macro energy breakdown available'
                                            }
                                        >
                                            {breakdown
                                                .filter(
                                                    ({ barPercentage }) =>
                                                        barPercentage > 0,
                                                )
                                                .map(
                                                    ({
                                                        key,
                                                        label,
                                                        color,
                                                        percentage,
                                                        barPercentage,
                                                    }) => (
                                                        <button
                                                            type="button"
                                                            key={key}
                                                            className="nutrition-overview-segment"
                                                            data-active={
                                                                activeKey ===
                                                                key
                                                            }
                                                            aria-pressed={
                                                                focusedMacro ===
                                                                key
                                                            }
                                                            aria-label={`${label}: ${percentage}% of macro energy`}
                                                            aria-describedby={
                                                                activeKey ===
                                                                key
                                                                    ? tooltipId
                                                                    : undefined
                                                            }
                                                            style={
                                                                {
                                                                    '--macro-color':
                                                                        color,
                                                                    width: `${barPercentage}%`,
                                                                } as React.CSSProperties
                                                            }
                                                            onPointerEnter={(
                                                                event,
                                                            ) => {
                                                                if (
                                                                    event.pointerType !==
                                                                    'touch'
                                                                )
                                                                    setHoveredMacro(
                                                                        key,
                                                                    );
                                                            }}
                                                            onFocus={() =>
                                                                setFocusedMacro(
                                                                    key,
                                                                )
                                                            }
                                                            onClick={(
                                                                event,
                                                            ) => {
                                                                setFocusedMacro(
                                                                    key,
                                                                );
                                                                event.currentTarget.focus(
                                                                    {
                                                                        preventScroll: true,
                                                                    },
                                                                );
                                                            }}
                                                        />
                                                    ),
                                                )}
                                        </div>
                                    </div>
                                </section>
                            )}
                            <table
                                className="nutrition-facts-table"
                                data-per-serving={
                                    servingWeight ? true : undefined
                                }
                                aria-label={
                                    variant !== 'sheet'
                                        ? undefined
                                        : servingWeight
                                          ? `Nutrition per serving (${servingGrams}) and per 100 g`
                                          : 'Nutrition per 100 g'
                                }
                            >
                                <thead>
                                    <tr>
                                        <th scope="col" aria-label="Nutrient" />
                                        {servingWeight && (
                                            <th scope="col">
                                                Per serving
                                                <span className="nutrition-facts-serving-weight">
                                                    {servingGrams}
                                                </span>
                                            </th>
                                        )}
                                        <th scope="col">
                                            {variant === 'sheet'
                                                ? 'Per 100g'
                                                : 'Per 100 g'}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <th scope="row">
                                            Calories
                                            {editor?.showRequiredMarkers && (
                                                <span
                                                    className="ingredient-required-marker"
                                                    aria-hidden="true"
                                                >
                                                    {' '}
                                                    *
                                                </span>
                                            )}
                                        </th>
                                        {servingWeight && (
                                            <td>
                                                {servingValue(
                                                    'caloriesPer100g',
                                                    'kcal',
                                                )}
                                            </td>
                                        )}
                                        <td>
                                            {nutritionValue(
                                                'caloriesPer100g',
                                                'Calories',
                                                'kcal',
                                            )}
                                        </td>
                                    </tr>
                                    {nutrients
                                        .filter(
                                            (row) =>
                                                !('choosable' in row) ||
                                                shows(row.key),
                                        )
                                        .map((nutrient) => (
                                            <tr
                                                key={nutrient.key}
                                                className={
                                                    'inset' in nutrient
                                                        ? 'nutrition-facts-inset'
                                                        : undefined
                                                }
                                            >
                                                <th scope="row">
                                                    {nutrient.label}
                                                    {editor?.showRequiredMarkers &&
                                                        [
                                                            'proteinPer100g',
                                                            'fatPer100g',
                                                            'carbohydratePer100g',
                                                        ].includes(
                                                            nutrient.key,
                                                        ) && (
                                                            <span
                                                                className="ingredient-required-marker"
                                                                aria-hidden="true"
                                                            >
                                                                {' '}
                                                                *
                                                            </span>
                                                        )}
                                                </th>
                                                {'lookedUp' in nutrient ? (
                                                    <>
                                                        {servingWeight && (
                                                            <td>
                                                                <NutritionAmount
                                                                    value={
                                                                        undefined
                                                                    }
                                                                    unavailable="—"
                                                                />
                                                            </td>
                                                        )}
                                                        <td>
                                                            <NutritionAmount
                                                                value={
                                                                    fatKinds?.[
                                                                        nutrient
                                                                            .key
                                                                    ]
                                                                }
                                                                unavailable={
                                                                    variant ===
                                                                    'sheet'
                                                                        ? '—'
                                                                        : 'N/A'
                                                                }
                                                            />
                                                        </td>
                                                    </>
                                                ) : (
                                                    <>
                                                        {servingWeight && (
                                                            <td>
                                                                {servingValue(
                                                                    nutrient.key,
                                                                )}
                                                            </td>
                                                        )}
                                                        <td>
                                                            {nutritionValue(
                                                                nutrient.key,
                                                                nutrient.label,
                                                            )}
                                                        </td>
                                                    </>
                                                )}
                                            </tr>
                                        ))}
                                </tbody>
                            </table>
                            {variant !== 'sheet' && (
                                <p className="nutrition-facts-note">
                                    N/A means the value isn’t available for this
                                    ingredient. Amounts are based on the
                                    ingredient’s nutrition data.
                                </p>
                            )}
                        </section>
                        <IngredientNutritionDetails
                            ingredient={resolvedIngredient}
                            lookupState={lookupState}
                            micronutrientEditor={editor?.micronutrients}
                            servingWeight={servingWeight}
                            footer={detailsFooter}
                            statusShown={lookupProblem !== undefined}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
