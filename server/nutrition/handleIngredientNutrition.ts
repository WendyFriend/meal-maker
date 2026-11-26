import { getNutritionForIngredients } from './getNutritionForIngredients.js';
import { NoFoodMatchError } from './lookupFood.js';
import { MealMakerApiError } from './mealmaker/client.js';

/** Only a real "no such food" is a 404; anything else can be tried again. */
function lookupFailure(error: unknown) {
    if (error instanceof NoFoodMatchError)
        return { status: 404, body: { message: 'No matching food found.' } };
    const status = error instanceof MealMakerApiError ? error.status : 502;
    if (status === 429)
        return {
            status,
            body: {
                message: 'Too many lookups right now. Try again in a minute.',
            },
        };
    return {
        status: status === 503 ? 503 : 502,
        body: { message: 'Could not load ingredient nutrition.' },
    };
}

export async function handleIngredientNutrition(input: unknown) {
    const name =
        typeof input === 'object' && input !== null && 'name' in input
            ? input.name
            : undefined;
    if (typeof name !== 'string' || !name.trim() || name.length > 200) {
        return {
            status: 400,
            body: { message: 'Provide an ingredient name.' },
        };
    }
    const { ingredientsWithNutrition, failures } =
        await getNutritionForIngredients([{ name: name.trim() }]);
    const ingredient = ingredientsWithNutrition[0];
    return ingredient
        ? { status: 200, body: ingredient }
        : lookupFailure(failures[0]?.error);
}
