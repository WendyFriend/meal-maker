import { useContext, useEffect, useRef, useState } from 'react';
import { IngredientCollectionContext } from '../../ingredients/IngredientCollectionContext';
import LoadingSpinner from '../../components/LoadingSpinner';
import type { MealIngredient } from '../../../shared/types/types';
import {
    MICRONUTRIENTS,
    type MicronutrientValues,
} from '../../../shared/micronutrients';
import MicronutrientList from './MicronutrientList';
import NutritionInfo from './NutritionInfo';
import FiberRow from './FiberRow';
import './MealMicronutrients.css';
import { SCOPES, type Scope } from './keyNutrientScopes';
import MealFats from './MealFats';
import TargetsSource from './TargetsSource';
import { useShowsKeyNutrients } from '../../settings';
import { useDailyTargets } from '../../hooks/useDailyTargets';
import NutrientFoodsSheet from './NutrientFoodsSheet';
import type { NutrientId } from '../../utils/nutrientFoods';
import MicronutrientContributors from './MicronutrientContributors';
import { useMicronutrientLookup } from '../../hooks/useMicronutrientLookup';
import { micronutrientLookupKey } from '../../services/micronutrientService';
import {
    micronutrientTotals,
    nutrientTotal,
} from '../../utils/micronutrientTotals';
import {
    recipeNutritionEnrichments,
    type RecipeNutritionEnrichment,
} from '../../utils/recipeNutrition';

const fiberTotal = (ingredients: MealIngredient[]) =>
    nutrientTotal(ingredients, ({ fiberPer100g }) => fiberPer100g);

function MealFiber({
    ingredients,
    scope,
    onOpen,
}: {
    ingredients: MealIngredient[];
    scope: Scope;
    onOpen?: () => void;
}) {
    const { total, contribution } = fiberTotal(ingredients);
    const { targets } = useDailyTargets();
    const missing = contribution.missing.length > 0;
    return (
        <FiberRow
            grams={total}
            label="Fibre"
            basis={SCOPES[scope].basis}
            missing={missing}
            onOpen={onOpen}
            trackWrapper={(track, percentageText) =>
                (track || missing) && (
                    <MicronutrientContributors
                        label="Fibre"
                        unit="g"
                        dailyValue={targets.fibre}
                        contribution={contribution}
                        scopeLabel={SCOPES[scope].contributors}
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
    /** A meal, a day, or a week's daily average (Weekly Report). */
    scope?: Scope;
    /** One serving of a batch recipe. */
    perServing?: boolean;
    onNutritionFound?: (enrichments: RecipeNutritionEnrichment[]) => void;
}) {
    const [openNutrient, setOpenNutrient] = useState<NutrientId | null>(null);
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
    const saved = useContext(IngredientCollectionContext)?.ingredients;
    const { totals: knownTotals, contributions } = micronutrientTotals(
        ingredients,
        data,
        saved,
    );
    // An empty day has nothing in it: zero, not unknown.
    const totals: MicronutrientValues =
        scope !== 'meal' && ingredients.length === 0
            ? Object.fromEntries(MICRONUTRIENTS.map(({ key }) => [key, 0]))
            : knownTotals;

    const shown = useShowsKeyNutrients();
    const names = SCOPES[scope];
    const fats = (
        <MealFats
            ingredients={ingredients}
            scope={scope}
            perServing={perServing}
        />
    );
    if (!shown)
        return (
            <>
                <div className="key-nutrients-card">
                    <p className="key-nutrients-hidden">
                        Key nutrients are hidden. Choose which to show in
                        Profile › Nutrients shown.
                    </p>
                </div>
                {fats}
            </>
        );
    const scopeLabel = perServing ? 'Per serving' : names.heading;

    return (
        <>
            <div className="key-nutrients-card">
                <section
                    className="ingredient-nutrition-details meal-micronutrients"
                    aria-label={names.region}
                    aria-busy={loading}
                >
                    <div className="ingredient-details-heading">
                        <div className="ingredient-details-title">
                            <h3>Key nutrients</h3>
                            <NutritionInfo label="About key nutrients">
                                {/* Key points, one line each, to skim. */}
                                <dl className="nutrition-about">
                                    {unmatchedNames.length > 0 && (
                                        <div>
                                            <dt>No key nutrients found for</dt>
                                            <dd>
                                                {new Intl.ListFormat('en-GB', {
                                                    type: 'conjunction',
                                                }).format(unmatchedNames)}
                                                , so{' '}
                                                {unmatchedNames.length > 1
                                                    ? 'they’re'
                                                    : 'it’s'}{' '}
                                                not in the totals.
                                            </dd>
                                        </div>
                                    )}
                                    <div>
                                        <dt>Targets</dt>
                                        <dd>
                                            <TargetsSource bare />. Change them
                                            in Profile › Daily targets.
                                        </dd>
                                    </div>
                                    <div>
                                        <dt>N/A</dt>
                                        <dd>
                                            No food has a value. Tap a bar to
                                            see which foods aren’t counted.
                                        </dd>
                                    </div>
                                </dl>
                            </NutritionInfo>
                        </div>
                        <span className="meal-micronutrients-heading-status">
                            {scopeLabel} · % of target
                            <span
                                className="meal-micronutrients-loading-indicator"
                                role={loading ? 'status' : undefined}
                                aria-label={
                                    loading
                                        ? 'Updating key nutrients'
                                        : undefined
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
                    <MicronutrientList
                        leadingItem={
                            <MealFiber
                                ingredients={ingredients}
                                scope={scope}
                                onOpen={() => setOpenNutrient('fibre')}
                            />
                        }
                        onOpen={setOpenNutrient}
                        amounts={totals}
                        basis={names.basis}
                        contributions={contributions}
                        contributionScope={names.contributors}
                    />
                    {openNutrient && (
                        <NutrientFoodsSheet
                            id={openNutrient}
                            amount={
                                openNutrient === 'fibre'
                                    ? ingredients.length
                                        ? fiberTotal(ingredients).total
                                        : 0
                                    : totals[openNutrient]
                            }
                            scopeLabel={scopeLabel}
                            onClose={() => setOpenNutrient(null)}
                        />
                    )}
                </section>
            </div>
            {fats}
        </>
    );
}
