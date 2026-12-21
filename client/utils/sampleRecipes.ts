import type { Recipe } from '../../shared/types/recipe';
import type { MealIngredient } from '../../shared/types/types';
import { everydayFood } from './browseFoods';

/**
 * Recipes to look at before signing in, as Foods shows everyday foods: a
 * few common, balanced meals made only of `everydayFood`s, so every number
 * is a USDA SR Legacy value already checked there (each food's other
 * vitamins and minerals are looked up by its FDC ID, as any food's are).
 */
function food(name: string, weight: number): MealIngredient {
    const { fdcId, description, per100g } = everydayFood(name);
    return {
        name,
        weight,
        nutritionSource: { fdcId, description },
        caloriesPer100g: per100g.kcal ?? 0,
        proteinPer100g: per100g.proteinG ?? 0,
        carbohydratePer100g: per100g.carbsG ?? 0,
        fatPer100g: per100g.fatG ?? 0,
        ...(per100g.fibreG != null && { fiberPer100g: per100g.fibreG }),
        ...(per100g.sugarG != null && { sugarPer100g: per100g.sugarG }),
        ...(per100g.satFatG != null && {
            saturatedFatPer100g: per100g.satFatG,
        }),
        ...(per100g.calciumMg != null && { calciumPer100g: per100g.calciumMg }),
        ...(per100g.ironMg != null && { ironPer100g: per100g.ironMg }),
        ...(per100g.vitaminCMg != null && {
            vitaminCPer100g: per100g.vitaminCMg,
        }),
    };
}

const recipe = (
    id: string,
    recipeName: string,
    ingredients: MealIngredient[],
    instructions: string[],
): Recipe => ({
    id: `sample-${id}`,
    userId: '',
    recipeName,
    ingredients,
    instructions,
    servings: 1,
});

export const SAMPLE_RECIPES: Recipe[] = [
    recipe(
        'overnight-oats',
        'Overnight oats with banana',
        [
            food('Oats', 40),
            food('Milk', 200),
            food('Banana', 100),
            food('Chia seeds', 10),
        ],
        [
            'Stir the oats, chia seeds and milk together in a jar.',
            'Cover and leave in the fridge overnight.',
            'Slice the banana over the top in the morning.',
        ],
    ),
    recipe(
        'egg-avocado-toast',
        'Egg and avocado toast',
        [
            food('Whole-wheat bread', 70),
            food('Eggs', 100),
            food('Avocado', 50),
            food('Tomato', 60),
        ],
        [
            'Boil the eggs for 9 minutes, then cool and slice them.',
            'Toast the bread and mash the avocado onto it.',
            'Top with the eggs and sliced tomato.',
        ],
    ),
    recipe(
        'yogurt-bowl',
        'Greek yogurt berry bowl',
        [
            food('Greek yogurt', 170),
            food('Strawberries', 100),
            food('Almonds', 20),
        ],
        [
            'Spoon the yogurt into a bowl.',
            'Top with sliced strawberries and roughly chopped almonds.',
        ],
    ),
    recipe(
        'chicken-quinoa-bowl',
        'Chicken quinoa bowl',
        [
            food('Chicken breast', 120),
            food('Quinoa, cooked', 150),
            food('Spinach', 40),
            food('Tomato', 80),
            food('Avocado', 50),
        ],
        [
            'Roast or pan-fry the chicken until cooked through, then slice it.',
            'Fill a bowl with the quinoa and spinach.',
            'Add the chicken, chopped tomato and sliced avocado.',
        ],
    ),
    recipe(
        'salmon-sweet-potato',
        'Salmon, sweet potato and broccoli',
        [food('Salmon', 150), food('Sweet potato', 200), food('Broccoli', 100)],
        [
            'Roast the sweet potato in wedges at 200°C for 25 minutes.',
            'Add the salmon to the tray for the last 12 minutes.',
            'Steam the broccoli and serve everything together.',
        ],
    ),
    recipe(
        'tofu-stir-fry',
        'Tofu and vegetable stir-fry',
        [
            food('Tofu, firm', 150),
            food('Bok choy, cooked', 100),
            food('Red capsicum', 80),
            food('Mushrooms', 80),
            food('Brown rice, cooked', 150),
            food('Sesame seeds', 5),
        ],
        [
            'Cube the tofu and fry it until golden.',
            'Add the sliced capsicum, mushrooms and bok choy and stir-fry for 4 minutes.',
            'Serve over the rice with the sesame seeds on top.',
        ],
    ),
    recipe(
        'lentil-rice-bowl',
        'Lentil and brown rice bowl',
        [
            food('Lentils, cooked', 150),
            food('Brown rice, cooked', 150),
            food('Carrot', 60),
            food('Spinach, cooked', 80),
        ],
        [
            'Warm the lentils and rice.',
            'Wilt the spinach in a pan and grate the carrot.',
            'Serve it all together in a bowl.',
        ],
    ),
];
