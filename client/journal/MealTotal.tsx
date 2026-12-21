import type { MealIngredient } from '../../shared/types/types';
import {
    knownNutritionIngredients,
    missingNutritionNames,
    totalNutrition,
} from '../utils/nutrition';

const listOf = (names: string[]) =>
    new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(names);

const amount = (value: number) => Number(value.toFixed(1));

/** A My Diary meal's "Total: … kcal · … g protein · …" line. */
export default function MealTotal({
    ingredients,
}: {
    ingredients: MealIngredient[];
}) {
    const known = knownNutritionIngredients(ingredients);
    const totals = totalNutrition(known);
    const missing = missingNutritionNames(ingredients).nutrition;
    return (
        <div
            className="journal-meal-total"
            role="group"
            aria-label="Meal total"
        >
            {known.length ? (
                <>
                    <span className="journal-meal-total-line">
                        <strong>Total:</strong> {amount(totals.calories)}
                        {' kcal · '}
                        {amount(totals.protein)}
                        {' g protein · '}
                        {amount(totals.carbohydrate)}
                        {' g carbs · '}
                        {amount(totals.fat)} g fat
                    </span>
                    {missing.length > 0 && (
                        <small>
                            Not counted: {listOf(missing)} (no nutrition)
                        </small>
                    )}
                </>
            ) : (
                'Nutrition unavailable for some ingredients.'
            )}
        </div>
    );
}
