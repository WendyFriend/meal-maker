import { useEffect, useRef } from 'react';
import LoadingSpinner from '../../components/LoadingSpinner';
import type { MealIngredient } from '../../../shared/types/types';
import {
    DAILY_VALUE_SOURCE,
    MICRONUTRIENTS,
    type MicronutrientValues,
} from '../../../shared/micronutrients';
import MicronutrientList from './MicronutrientList';
import NutritionInfo from './NutritionInfo';
import FiberRow from './FiberRow';
import MicronutrientContributors from './MicronutrientContributors';
import { useMicronutrientLookup } from '../../hooks/useMicronutrientLookup';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { micronutrientLookupKey } from '../../services/micronutrientService';
import {
    micronutrientTotals,
    nutrientTotal,
} from '../../utils/micronutrientTotals';
import {
    recipeNutritionEnrichments,
    type RecipeNutritionEnrichment,
} from '../../utils/recipeNutrition';

const WIDE_NUTRIENTS_QUERY = '(min-width: 900px)';

function MealFiber({
    ingredients,
    scope,
    colored,
}: {
    ingredients: MealIngredient[];
    scope: 'meal' | 'day';
    colored: boolean;
}) {
    const { total, contribution } = nutrientTotal(
        ingredients,
        ({ fiberPer100g }) => fiberPer100g,
    );
    const label = scope === 'day' ? 'Fibre' : 'Fiber';
    const missing = contribution.missing.length > 0;
    return (
        <FiberRow
            grams={total}
            label={label}
            basis={scope === 'day' ? 'for this day' : 'in this meal'}
            missing={missing}
            colored={colored}
            trackWrapper={(track, percentageText) =>
                (track || missing) && (
                    <MicronutrientContributors
                        label={label}
                        unit="g"
                        contribution={contribution}
                        scopeLabel={scope === 'day' ? 'this day' : 'this meal'}
                        percentageText={track ? percentageText : 'N/A'}
                        trigger={
                            track || (
                                <span className="micronutrient-missing-trigger">
                                    See missing ingredients
                                </span>
                            )
                        }
                    />
                )
            }
        />
    );
}

export default function MealMicronutrients({
    ingredients,
    scope = 'meal',
    perServing = false,
    onNutritionFound,
}: {
    ingredients: MealIngredient[];
    scope?: 'meal' | 'day';
    /** One serving of a batch recipe. */
    perServing?: boolean;
    onNutritionFound?: (enrichments: RecipeNutritionEnrichment[]) => void;
}) {
    // Wide screens show them as the ingredient sheet's vitamins & minerals:
    // each nutrient's icon and colour, two to a row (MealResult's listing
    // lays them out as tiles).
    const colored = useMediaQuery(WIDE_NUTRIENTS_QUERY);
    const { data, loading, failed, unmatched, retry } = useMicronutrientLookup(
        ingredients.filter(({ weight }) => weight > 0),
    );
    const unmatchedNames = [
        ...new Set(
            ingredients
                .map(({ name }) => name)
                .filter((name) =>
                    unmatched.includes(micronutrientLookupKey(name)),
                ),
        ),
    ];
    const lastReported = useRef('');
    useEffect(() => {
        if (!onNutritionFound) return;
        const enrichments = recipeNutritionEnrichments(ingredients, data);
        const fingerprint = JSON.stringify(enrichments);
        if (!enrichments.length) {
            lastReported.current = '';
            return;
        }
        if (fingerprint === lastReported.current) return;
        lastReported.current = fingerprint;
        onNutritionFound(enrichments);
    }, [ingredients, data, onNutritionFound]);
    const { totals: knownTotals, contributions } = micronutrientTotals(
        ingredients,
        data,
    );
    // An empty day has nothing in it: zero, not unknown.
    const totals: MicronutrientValues =
        scope === 'day' && ingredients.length === 0
            ? Object.fromEntries(MICRONUTRIENTS.map(({ key }) => [key, 0]))
            : knownTotals;

    return (
        <section
            className="ingredient-nutrition-details meal-micronutrients"
            aria-label={
                scope === 'day' ? 'Daily key nutrients' : 'Meal key nutrients'
            }
            aria-busy={loading}
        >
            <div className="ingredient-details-heading">
                <div className="ingredient-details-title">
                    <h3>Key nutrients</h3>
                    <NutritionInfo label="About key nutrients">
                        {' '}
                        <p className="ingredient-details-note">
                            Based on{' '}
                            {scope === 'day'
                                ? 'foods logged for this day'
                                : 'the ingredient amounts above'}{' '}
                            and{' '}
                            <a
                                href={DAILY_VALUE_SOURCE}
                                target="_blank"
                                rel="noreferrer"
                            >
                                FDA Daily Values
                            </a>{' '}
                            for adults and children 4+. Missing ingredient data
                            for vitamins and minerals is looked up from
                            Nutrition Lab reference foods. Fiber uses available
                            ingredient data. Totals include every ingredient
                            with an available value; tap the nutrient bar to see
                            which ingredients are excluded. N/A means no
                            ingredient has an available value for that nutrient.
                        </p>{' '}
                    </NutritionInfo>
                </div>
                <span className="meal-micronutrients-heading-status">
                    {scope === 'day'
                        ? 'This day'
                        : perServing
                          ? 'Per serving'
                          : 'This meal'}{' '}
                    · % DV
                    <span
                        className="meal-micronutrients-loading-indicator"
                        role={loading ? 'status' : undefined}
                        aria-label={
                            loading ? 'Updating key nutrients' : undefined
                        }
                    >
                        {loading && <LoadingSpinner size="small" />}
                    </span>
                </span>
            </div>
            {failed.length > 0 && (
                <p className="ingredient-details-note" role="status">
                    Some ingredient data could not be loaded.{' '}
                    <button type="button" onClick={retry}>
                        Try again
                    </button>
                </p>
            )}
            {unmatchedNames.length > 0 && (
                <p className="ingredient-details-note" role="status">
                    No matching food found for {unmatchedNames.join(', ')}.
                </p>
            )}
            <MicronutrientList
                colored={colored}
                leadingItem={
                    <MealFiber
                        ingredients={ingredients}
                        scope={scope}
                        colored={colored}
                    />
                }
                amounts={totals}
                basis={scope === 'day' ? 'for this day' : 'in this meal'}
                contributions={contributions}
                contributionScope={scope === 'day' ? 'this day' : 'this meal'}
            />
        </section>
    );
}
