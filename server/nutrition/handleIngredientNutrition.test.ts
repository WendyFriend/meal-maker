// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest';
import { handleIngredientNutrition } from './handleIngredientNutrition.js';
import { getNutritionForIngredients } from './getNutritionForIngredients.js';
import { NoFoodMatchError } from './lookupFood.js';
import { MealMakerApiError } from './mealmaker/client.js';

vi.mock('./getNutritionForIngredients.js', () => ({
    getNutritionForIngredients: vi.fn(),
}));

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getNutritionForIngredients).mockResolvedValue({
        ingredientsWithNutrition: [],
        failures: [{ name: 'rice', error: new NoFoodMatchError('rice') }],
    });
});

it('looks up the trimmed name with Nutrition Lab', async () => {
    await handleIngredientNutrition({ name: ' rice ' });
    expect(getNutritionForIngredients).toHaveBeenCalledWith([{ name: 'rice' }]);
});

it('rejects a missing name without looking up nutrition', async () => {
    expect((await handleIngredientNutrition({ name: '  ' })).status).toBe(400);
    expect(getNutritionForIngredients).not.toHaveBeenCalled();
});

it.each([
    ['no such food', new NoFoodMatchError('rice'), 404],
    ['a rate limit', new MealMakerApiError(429, 'RATE_LIMITED', ''), 429],
    ['an outage', new MealMakerApiError(503, undefined, ''), 503],
    ['a missing endpoint', new MealMakerApiError(404, undefined, ''), 502],
    ['a timeout', new DOMException('Timed out', 'TimeoutError'), 502],
])('answers %s with its own status', async (_, error, status) => {
    vi.mocked(getNutritionForIngredients).mockResolvedValue({
        ingredientsWithNutrition: [],
        failures: [{ name: 'rice', error }],
    });
    expect((await handleIngredientNutrition({ name: 'rice' })).status).toBe(
        status,
    );
});
