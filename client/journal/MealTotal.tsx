import type { MealIngredient } from '../../shared/types/types';
import {
    hasUnavailableNutrition,
    knownNutritionIngredients,
    totalNutrition,
} from '../utils/nutrition';

const amount = (value: number) => Number(value.toFixed(1));

/** A My Diary meal's "Total: … kcal · … g protein · …" line. */
export default function MealTotal({
    ingredients,
}: {
    ingredients: MealIngredient[];
}) {
    const known = knownNutritionIngredients(ingredients);
    const totals = totalNutrition(known);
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
                    {hasUnavailableNutrition(ingredients) && (
                        <small>
                            Based on ingredients with available nutrition data
                        </small>
                    )}
                </>
            ) : (
                'Nutrition unavailable for some ingredients.'
            )}
        </div>
    );
}
