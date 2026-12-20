import type { MealIngredient } from '../../../shared/types/types';
import { useMicronutrientLookup } from '../../hooks/useMicronutrientLookup';
import { micronutrientLookupKey } from '../../services/micronutrientService';
import { useShowsNutrient } from '../../settings';
import { FAT_KINDS, fatKindsOf } from '../../utils/fatKinds';
import { nutrientTotal } from '../../utils/micronutrientTotals';
import { dailyValueText } from '../../utils/nutrition';
import { SCOPES, type Scope } from './keyNutrientScopes';
import MicronutrientContributors from './MicronutrientContributors';
import './MealFats.css';

/** The Dietary Guidelines' limit: under 10% of calories from saturated fat. */
const SATURATED_LIMIT = 10;

const grams = (amount: number) => `${Number(amount.toFixed(1))} g`;

/**
 * The kinds of fat in a meal, a day or an average day, as Cronometer's
 * Lipids and MyFitnessPal's Nutrients list them: the total (a bar split
 * by kind once there are several, `FAT_KINDS`), then each kind's grams and
 * share of the fat, its bar opening the foods behind it (as Key
 * nutrients'); saturated fat also as a share of the calories against the
 * Dietary Guidelines' 10%.
 */
export default function MealFats({
    ingredients,
    scope,
    perServing = false,
}: {
    ingredients: MealIngredient[];
    scope: Scope;
    /** One serving of a batch recipe (as Key nutrients). */
    perServing?: boolean;
}) {
    const shows = useShowsNutrient();
    const kinds = FAT_KINDS.filter(({ key }) => shows(key));
    // Only foods missing a kind are looked up (one cached request each,
    // shared with Key nutrients'); recipe foods and foods marked not to be
    // looked up keep their own.
    const { data: lookups } = useMicronutrientLookup(
        ingredients.filter(
            (ingredient) =>
                ingredient.weight > 0 &&
                ingredient.saturatedFatPer100g === undefined &&
                !ingredient.servingWeight &&
                !ingredient.unavailableMicronutrients?.length,
        ),
        { includeSaturatedFat: kinds.length > 0 },
    );
    if (!kinds.length) return null;

    const names = SCOPES[scope];
    const fat = nutrientTotal(ingredients, ({ fatPer100g }) => fatPer100g);
    const calories = nutrientTotal(
        ingredients,
        ({ caloriesPer100g }) => caloriesPer100g,
    ).total;
    const rows = kinds.map((kind) => ({
        ...kind,
        ...nutrientTotal(
            ingredients,
            (ingredient) =>
                fatKindsOf(
                    ingredient,
                    lookups[micronutrientLookupKey(ingredient.name)],
                )[kind.key],
        ),
    }));
    const totalFat = fat.total ?? 0;
    const shareOfFat = (amount: number | undefined) =>
        amount !== undefined && totalFat > 0 ? (amount / totalFat) * 100 : 0;

    return (
        <section
            className="key-nutrients-card meal-fats"
            aria-label={`Fats ${names.basis}`}
        >
            <div className="ingredient-details-heading">
                <h3>Fats</h3>
                <span className="meal-micronutrients-heading-status">
                    {perServing ? 'Per serving' : names.heading} · % of fat
                </span>
            </div>
            <p className="meal-fats-total">
                Total fat
                <strong>
                    {fat.total === undefined ? 'N/A' : grams(fat.total)}
                </strong>
            </p>
            {/* Each kind's share of the fat; the rest (other fats, and
                what isn't known) stays the track's own colour. One kind
                needs none: its row's bar says it. */}
            {rows.length > 1 && (
                <div className="meal-fats-split" aria-hidden="true">
                    {rows.map(({ key, total }) => (
                        <span
                            key={key}
                            data-nutrient={key}
                            style={{
                                width: `${Math.min(100, shareOfFat(total))}%`,
                            }}
                        />
                    ))}
                </div>
            )}
            <ul className="ingredient-micronutrients meal-fats-kinds">
                {rows.map(({ key, label, total, contribution }) => {
                    const share = shareOfFat(total);
                    const shareText = dailyValueText(share);
                    const saturatedShare =
                        key === 'saturatedFatPer100g' &&
                        total !== undefined &&
                        calories
                            ? ((total * 9) / calories) * 100
                            : undefined;
                    const missing = contribution.missing.length > 0;
                    return (
                        <li key={key} data-nutrient={key}>
                            <div className="ingredient-micronutrient-label">
                                <svg
                                    className="nutrient-icon ingredient-micronutrient-icon"
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                >
                                    <path d="M12 3.5s-6 6.6-6 10.6a6 6 0 0 0 12 0c0-4-6-10.6-6-10.6Z" />
                                </svg>
                                <span className="meal-fats-name">{label}</span>
                                <span className="ingredient-micronutrient-value">
                                    <span>
                                        {total === undefined
                                            ? 'N/A'
                                            : grams(total)}
                                    </span>
                                </span>
                            </div>
                            {(total !== undefined || missing) && (
                                <MicronutrientContributors
                                    label={label}
                                    unit="g"
                                    shareOf="the fat"
                                    contribution={contribution}
                                    scopeLabel={names.contributors}
                                    percentageText={
                                        total === undefined ? 'N/A' : shareText
                                    }
                                    trigger={
                                        total === undefined ? (
                                            <span className="micronutrient-missing-trigger">
                                                See missing ingredients
                                            </span>
                                        ) : (
                                            <>
                                                <progress
                                                    max={100}
                                                    value={Math.min(100, share)}
                                                    aria-label={`${label} share of the fat ${names.basis}`}
                                                    aria-valuetext={`${shareText} of the fat`}
                                                />
                                                <span aria-hidden="true">
                                                    {shareText}
                                                </span>
                                            </>
                                        )
                                    }
                                />
                            )}
                            {saturatedShare !== undefined && (
                                <p
                                    className="meal-fats-note"
                                    data-over={
                                        saturatedShare >= SATURATED_LIMIT ||
                                        undefined
                                    }
                                >
                                    {Math.round(saturatedShare)}% of calories ·
                                    under {SATURATED_LIMIT}% is advised
                                </p>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
