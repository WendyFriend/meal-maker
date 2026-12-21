import type { FoodSearchResult } from '../services/foodSearchService';
import { FIBER_DAILY_VALUE_GRAMS } from '../../shared/micronutrients';
import { NUTRIENT_FOODS, nutrientFacts, perServing } from './nutrientFoods';

/**
 * Who can eat a food: plant-based (vegan), vegetarian (with dairy or
 * eggs) or neither (meat and fish).
 */
type Diet = 'plant' | 'veg' | 'meat';

/**
 * Everyday foods to browse on Foods before anything is typed: USDA SR
 * Legacy per-100 g values (unrounded, read from its CSV), their FDC IDs
 * (pictures checked: each is in `NUTRIENT_FOODS` or `COMMON_FOODS`).
 * Protein first, then dairy, grains, vegetables, fruit, nuts and seeds.
 */
type BrowseFood = FoodSearchResult & { diet: Diet };

const BROWSE_FOODS: BrowseFood[] = [
    {
        name: 'Eggs',
        fdcId: 173424,
        diet: 'veg',
        description: 'Egg, whole, cooked, hard-boiled',
        per100g: {
            kcal: 155,
            proteinG: 12.58,
            carbsG: 1.12,
            fatG: 10.61,
            fibreG: 0,
            sugarG: 1.12,
            satFatG: 3.267,
            calciumMg: 50,
            ironMg: 1.19,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Chicken breast',
        fdcId: 171477,
        diet: 'meat',
        description:
            'Chicken, broilers or fryers, breast, meat only, cooked, roasted',
        per100g: {
            kcal: 165,
            proteinG: 31.02,
            carbsG: 0,
            fatG: 3.57,
            fibreG: 0,
            sugarG: 0,
            satFatG: 1.01,
            calciumMg: 15,
            ironMg: 1.04,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Salmon',
        fdcId: 175168,
        diet: 'meat',
        description: 'Fish, salmon, Atlantic, farmed, cooked, dry heat',
        per100g: {
            kcal: 206,
            proteinG: 22.1,
            carbsG: 0,
            fatG: 12.35,
            fibreG: 0,
            sugarG: 0,
            satFatG: 2.397,
            calciumMg: 15,
            ironMg: 0.34,
            vitaminCMg: 3.7,
        },
    },
    {
        name: 'Tuna, canned',
        fdcId: 173709,
        diet: 'meat',
        description:
            "Fish, tuna, light, canned in water, drained solids (Includes foods for USDA's Food Distribution Program)",
        per100g: {
            kcal: 86,
            proteinG: 19.44,
            carbsG: 0,
            fatG: 0.96,
            fibreG: 0,
            sugarG: 0,
            satFatG: 0.211,
            calciumMg: 17,
            ironMg: 1.63,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Prawns',
        fdcId: 171971,
        diet: 'meat',
        description:
            'Crustaceans, shrimp, mixed species, cooked, moist heat (may contain additives to retain moisture)',
        per100g: {
            kcal: 119,
            proteinG: 22.78,
            carbsG: 1.52,
            fatG: 1.7,
            fibreG: 0,
            sugarG: 0,
            satFatG: 0.521,
            calciumMg: 91,
            ironMg: 0.32,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Beef mince',
        fdcId: 174033,
        diet: 'meat',
        description:
            'Beef, ground, 85% lean meat / 15% fat, patty, cooked, pan-broiled',
        per100g: {
            kcal: 232,
            proteinG: 24.62,
            carbsG: 0,
            fatG: 14.02,
            fibreG: 0,
            sugarG: 0,
            satFatG: 5.331,
            calciumMg: 20,
            ironMg: 2.68,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Turkey breast',
        fdcId: 171496,
        diet: 'meat',
        description: 'Turkey, whole, breast, meat only, cooked, roasted',
        per100g: {
            kcal: 147,
            proteinG: 30.13,
            carbsG: 0,
            fatG: 2.08,
            fibreG: 0,
            sugarG: 0,
            satFatG: 0.593,
            calciumMg: 9,
            ironMg: 0.71,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Tofu, firm',
        fdcId: 172475,
        diet: 'plant',
        description: 'Tofu, raw, firm, prepared with calcium sulfate',
        per100g: {
            kcal: 144,
            proteinG: 17.27,
            carbsG: 2.78,
            fatG: 8.72,
            fibreG: 2.3,
            satFatG: 1.261,
            calciumMg: 683,
            ironMg: 2.66,
            vitaminCMg: 0.2,
        },
    },
    {
        name: 'Edamame',
        fdcId: 168411,
        diet: 'plant',
        description: 'Edamame, frozen, prepared',
        per100g: {
            kcal: 121,
            proteinG: 11.91,
            carbsG: 8.91,
            fatG: 5.2,
            fibreG: 5.2,
            sugarG: 2.18,
            satFatG: 0.62,
            calciumMg: 63,
            ironMg: 2.27,
            vitaminCMg: 6.1,
        },
    },
    {
        name: 'Lentils, cooked',
        fdcId: 172421,
        diet: 'plant',
        description: 'Lentils, mature seeds, cooked, boiled, without salt',
        per100g: {
            kcal: 116,
            proteinG: 9.02,
            carbsG: 20.13,
            fatG: 0.38,
            fibreG: 7.9,
            sugarG: 1.8,
            satFatG: 0.053,
            calciumMg: 19,
            ironMg: 3.33,
            vitaminCMg: 1.5,
        },
    },
    {
        name: 'Chickpeas, cooked',
        fdcId: 173757,
        diet: 'plant',
        description:
            'Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt',
        per100g: {
            kcal: 164,
            proteinG: 8.86,
            carbsG: 27.42,
            fatG: 2.59,
            fibreG: 7.6,
            sugarG: 4.8,
            satFatG: 0.269,
            calciumMg: 49,
            ironMg: 2.89,
            vitaminCMg: 1.3,
        },
    },
    {
        name: 'Black beans, cooked',
        fdcId: 173735,
        diet: 'plant',
        description: 'Beans, black, mature seeds, cooked, boiled, without salt',
        per100g: {
            kcal: 132,
            proteinG: 8.86,
            carbsG: 23.71,
            fatG: 0.54,
            fibreG: 8.7,
            sugarG: 0.32,
            satFatG: 0.139,
            calciumMg: 27,
            ironMg: 2.1,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Greek yogurt',
        fdcId: 171304,
        diet: 'veg',
        description: 'Yogurt, Greek, plain, whole milk',
        per100g: {
            kcal: 97,
            proteinG: 9,
            carbsG: 3.98,
            fatG: 5,
            fibreG: 0,
            sugarG: 4,
            satFatG: 2.395,
            calciumMg: 100,
            ironMg: 0,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Milk',
        fdcId: 171265,
        diet: 'veg',
        description: 'Milk, whole, 3.25% milkfat, with added vitamin D',
        per100g: {
            kcal: 61,
            proteinG: 3.15,
            carbsG: 4.8,
            fatG: 3.25,
            fibreG: 0,
            sugarG: 5.05,
            satFatG: 1.865,
            calciumMg: 113,
            ironMg: 0.03,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Cottage cheese',
        fdcId: 172179,
        diet: 'veg',
        description: 'Cheese, cottage, creamed, large or small curd',
        per100g: {
            kcal: 98,
            proteinG: 11.12,
            carbsG: 3.38,
            fatG: 4.3,
            fibreG: 0,
            sugarG: 2.67,
            satFatG: 1.718,
            calciumMg: 83,
            ironMg: 0.07,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Cheddar',
        fdcId: 173414,
        diet: 'veg',
        description:
            "Cheese, cheddar (Includes foods for USDA's Food Distribution Program)",
        per100g: {
            kcal: 403,
            proteinG: 22.87,
            carbsG: 3.37,
            fatG: 33.31,
            fibreG: 0,
            sugarG: 0.48,
            satFatG: 18.867,
            calciumMg: 710,
            ironMg: 0.14,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Oats',
        fdcId: 173904,
        diet: 'plant',
        description: 'Cereals, oats, regular and quick, not fortified, dry',
        per100g: {
            kcal: 379,
            proteinG: 13.15,
            carbsG: 67.7,
            fatG: 6.52,
            fibreG: 10.1,
            sugarG: 0.99,
            satFatG: 1.11,
            calciumMg: 52,
            ironMg: 4.25,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Brown rice, cooked',
        fdcId: 169704,
        diet: 'plant',
        description:
            "Rice, brown, long-grain, cooked (Includes foods for USDA's Food Distribution Program)",
        per100g: {
            kcal: 123,
            proteinG: 2.74,
            carbsG: 25.58,
            fatG: 0.97,
            fibreG: 1.6,
            sugarG: 0.24,
            satFatG: 0.26,
            calciumMg: 3,
            ironMg: 0.56,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Quinoa, cooked',
        fdcId: 168917,
        diet: 'plant',
        description: 'Quinoa, cooked',
        per100g: {
            kcal: 120,
            proteinG: 4.4,
            carbsG: 21.3,
            fatG: 1.92,
            fibreG: 2.8,
            sugarG: 0.87,
            satFatG: 0.231,
            calciumMg: 17,
            ironMg: 1.49,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Whole-wheat bread',
        fdcId: 172688,
        diet: 'plant',
        description: 'Bread, whole-wheat, commercially prepared',
        per100g: {
            kcal: 252,
            proteinG: 12.45,
            carbsG: 42.71,
            fatG: 3.5,
            fibreG: 6,
            sugarG: 4.34,
            satFatG: 0.722,
            calciumMg: 161,
            ironMg: 2.47,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Broccoli',
        fdcId: 170379,
        diet: 'plant',
        description: 'Broccoli, raw',
        per100g: {
            kcal: 34,
            proteinG: 2.82,
            carbsG: 6.64,
            fatG: 0.37,
            fibreG: 2.6,
            sugarG: 1.7,
            satFatG: 0.114,
            calciumMg: 47,
            ironMg: 0.73,
            vitaminCMg: 89.2,
        },
    },
    {
        name: 'Spinach',
        fdcId: 168462,
        diet: 'plant',
        description: 'Spinach, raw',
        per100g: {
            kcal: 23,
            proteinG: 2.86,
            carbsG: 3.63,
            fatG: 0.39,
            fibreG: 2.2,
            sugarG: 0.42,
            satFatG: 0.063,
            calciumMg: 99,
            ironMg: 2.71,
            vitaminCMg: 28.1,
        },
    },
    {
        name: 'Sweet potato',
        fdcId: 168482,
        diet: 'plant',
        description:
            "Sweet potato, raw, unprepared (Includes foods for USDA's Food Distribution Program)",
        per100g: {
            kcal: 86,
            proteinG: 1.57,
            carbsG: 20.12,
            fatG: 0.05,
            fibreG: 3,
            sugarG: 4.18,
            satFatG: 0.018,
            calciumMg: 30,
            ironMg: 0.61,
            vitaminCMg: 2.4,
        },
    },
    {
        name: 'Potato, baked',
        fdcId: 170093,
        diet: 'plant',
        description: 'Potatoes, baked, flesh and skin, without salt',
        per100g: {
            kcal: 93,
            proteinG: 2.5,
            carbsG: 21.15,
            fatG: 0.13,
            fibreG: 2.2,
            sugarG: 1.18,
            satFatG: 0.034,
            calciumMg: 15,
            ironMg: 1.08,
            vitaminCMg: 9.6,
        },
    },
    {
        name: 'Red capsicum',
        fdcId: 170108,
        diet: 'plant',
        description: 'Peppers, sweet, red, raw',
        per100g: {
            kcal: 26,
            proteinG: 0.99,
            carbsG: 6.03,
            fatG: 0.3,
            fibreG: 2.1,
            sugarG: 4.2,
            satFatG: 0.059,
            calciumMg: 7,
            ironMg: 0.43,
            vitaminCMg: 127.7,
        },
    },
    {
        name: 'Tomato',
        fdcId: 170457,
        diet: 'plant',
        description: 'Tomatoes, red, ripe, raw, year round average',
        per100g: {
            kcal: 18,
            proteinG: 0.88,
            carbsG: 3.89,
            fatG: 0.2,
            fibreG: 1.2,
            sugarG: 2.63,
            satFatG: 0.028,
            calciumMg: 10,
            ironMg: 0.27,
            vitaminCMg: 13.7,
        },
    },
    {
        name: 'Carrot',
        fdcId: 170393,
        diet: 'plant',
        description: 'Carrots, raw',
        per100g: {
            kcal: 41,
            proteinG: 0.93,
            carbsG: 9.58,
            fatG: 0.24,
            fibreG: 2.8,
            sugarG: 4.74,
            satFatG: 0.032,
            calciumMg: 33,
            ironMg: 0.3,
            vitaminCMg: 5.9,
        },
    },
    {
        name: 'Mushrooms',
        fdcId: 168434,
        diet: 'plant',
        description: 'Mushrooms, brown, italian, or crimini, raw',
        per100g: {
            kcal: 22,
            proteinG: 2.5,
            carbsG: 4.3,
            fatG: 0.1,
            fibreG: 0.6,
            sugarG: 1.72,
            satFatG: 0.014,
            calciumMg: 18,
            ironMg: 0.4,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Avocado',
        fdcId: 171705,
        diet: 'plant',
        description: 'Avocados, raw, all commercial varieties',
        per100g: {
            kcal: 160,
            proteinG: 2,
            carbsG: 8.53,
            fatG: 14.66,
            fibreG: 6.7,
            sugarG: 0.66,
            satFatG: 2.126,
            calciumMg: 12,
            ironMg: 0.55,
            vitaminCMg: 10,
        },
    },
    {
        name: 'Banana',
        fdcId: 173944,
        diet: 'plant',
        description: 'Bananas, raw',
        per100g: {
            kcal: 89,
            proteinG: 1.09,
            carbsG: 22.84,
            fatG: 0.33,
            fibreG: 2.6,
            sugarG: 12.23,
            satFatG: 0.112,
            calciumMg: 5,
            ironMg: 0.26,
            vitaminCMg: 8.7,
        },
    },
    {
        name: 'Strawberries',
        fdcId: 167762,
        diet: 'plant',
        description: 'Strawberries, raw',
        per100g: {
            kcal: 32,
            proteinG: 0.67,
            carbsG: 7.68,
            fatG: 0.3,
            fibreG: 2,
            sugarG: 4.89,
            satFatG: 0.015,
            calciumMg: 16,
            ironMg: 0.41,
            vitaminCMg: 58.8,
        },
    },
    {
        name: 'Orange',
        fdcId: 169097,
        diet: 'plant',
        description: 'Oranges, raw, all commercial varieties',
        per100g: {
            kcal: 47,
            proteinG: 0.94,
            carbsG: 11.75,
            fatG: 0.12,
            fibreG: 2.4,
            sugarG: 9.35,
            satFatG: 0.015,
            calciumMg: 40,
            ironMg: 0.1,
            vitaminCMg: 53.2,
        },
    },
    {
        name: 'Almonds',
        fdcId: 170567,
        diet: 'plant',
        description: 'Nuts, almonds',
        per100g: {
            kcal: 579,
            proteinG: 21.15,
            carbsG: 21.55,
            fatG: 49.93,
            fibreG: 12.5,
            sugarG: 4.35,
            satFatG: 3.802,
            calciumMg: 269,
            ironMg: 3.71,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Chia seeds',
        fdcId: 170554,
        diet: 'plant',
        description: 'Seeds, chia seeds, dried',
        per100g: {
            kcal: 486,
            proteinG: 16.54,
            carbsG: 42.12,
            fatG: 30.74,
            fibreG: 34.4,
            satFatG: 3.33,
            calciumMg: 631,
            ironMg: 7.72,
            vitaminCMg: 1.6,
        },
    },
    {
        name: 'Pumpkin seeds',
        fdcId: 170556,
        diet: 'plant',
        description: 'Seeds, pumpkin and squash seed kernels, dried',
        per100g: {
            kcal: 559,
            proteinG: 30.23,
            carbsG: 10.71,
            fatG: 49.05,
            fibreG: 6,
            sugarG: 1.4,
            satFatG: 8.659,
            calciumMg: 46,
            ironMg: 8.82,
            vitaminCMg: 1.9,
        },
    },
];

/**
 * The other plant foods on Key nutrients' "Foods rich in" lists for iron,
 * calcium and zinc (`NUTRIENT_FOODS`), reached only through their tags:
 * USDA SR Legacy per-100 g values as above.
 */
const RICH_FOODS: BrowseFood[] = [
    {
        name: 'Soybeans, cooked',
        fdcId: 174271,
        diet: 'plant',
        description: 'Soybeans, mature cooked, boiled, without salt',
        per100g: {
            kcal: 172,
            proteinG: 18.21,
            carbsG: 8.36,
            fatG: 8.97,
            fibreG: 6,
            sugarG: 3,
            satFatG: 1.297,
            calciumMg: 102,
            ironMg: 5.14,
            vitaminCMg: 1.7,
        },
    },
    {
        name: 'Dark chocolate',
        fdcId: 170273,
        diet: 'plant',
        description: 'Chocolate, dark, 70-85% cacao solids',
        per100g: {
            kcal: 598,
            proteinG: 7.79,
            carbsG: 45.9,
            fatG: 42.63,
            fibreG: 10.9,
            sugarG: 23.99,
            satFatG: 24.489,
            calciumMg: 73,
            ironMg: 11.9,
        },
    },
    {
        name: 'White beans, cooked',
        fdcId: 175203,
        diet: 'plant',
        description: 'Beans, white, mature seeds, cooked, boiled, without salt',
        per100g: {
            kcal: 139,
            proteinG: 9.73,
            carbsG: 25.09,
            fatG: 0.35,
            fibreG: 6.3,
            sugarG: 0.34,
            satFatG: 0.091,
            calciumMg: 90,
            ironMg: 3.7,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Spinach, cooked',
        fdcId: 168463,
        diet: 'plant',
        description: 'Spinach, cooked, boiled, drained, without salt',
        per100g: {
            kcal: 23,
            proteinG: 2.97,
            carbsG: 3.75,
            fatG: 0.26,
            fibreG: 2.4,
            sugarG: 0.43,
            satFatG: 0.043,
            calciumMg: 136,
            ironMg: 3.57,
            vitaminCMg: 9.8,
        },
    },
    {
        name: 'Kidney beans, cooked',
        fdcId: 173740,
        diet: 'plant',
        description:
            'Beans, kidney, all types, mature seeds, cooked, boiled, without salt',
        per100g: {
            kcal: 127,
            proteinG: 8.67,
            carbsG: 22.8,
            fatG: 0.5,
            fibreG: 6.4,
            sugarG: 0.32,
            satFatG: 0.073,
            calciumMg: 35,
            ironMg: 2.22,
            vitaminCMg: 1.2,
        },
    },
    {
        name: 'Soy milk, fortified',
        fdcId: 172456,
        diet: 'plant',
        description:
            'Soymilk, original and vanilla, with added calcium, vitamins A and D',
        per100g: {
            kcal: 43,
            proteinG: 2.6,
            carbsG: 4.92,
            fatG: 1.47,
            fibreG: 0.2,
            sugarG: 3.65,
            satFatG: 0.205,
            calciumMg: 123,
            ironMg: 0.42,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Kale, cooked',
        fdcId: 169238,
        diet: 'plant',
        description: 'Kale, cooked, boiled, drained, without salt',
        per100g: {
            kcal: 36,
            proteinG: 2.94,
            carbsG: 5.3,
            fatG: 1.21,
            fibreG: 4,
            sugarG: 1.21,
            satFatG: 0.175,
            calciumMg: 150,
            ironMg: 0.84,
            vitaminCMg: 17.8,
        },
    },
    {
        name: 'Bok choy, cooked',
        fdcId: 170391,
        diet: 'plant',
        description:
            'Cabbage, chinese (pak-choi), cooked, boiled, drained, without salt',
        per100g: {
            kcal: 12,
            proteinG: 1.56,
            carbsG: 1.78,
            fatG: 0.16,
            fibreG: 1,
            sugarG: 0.83,
            satFatG: 0.021,
            calciumMg: 93,
            ironMg: 1.04,
            vitaminCMg: 26,
        },
    },
    {
        name: 'Collard greens, cooked',
        fdcId: 170407,
        diet: 'plant',
        description: 'Collards, cooked, boiled, drained, without salt',
        per100g: {
            kcal: 33,
            proteinG: 2.71,
            carbsG: 5.65,
            fatG: 0.72,
            fibreG: 4,
            sugarG: 0.4,
            satFatG: 0.047,
            calciumMg: 141,
            ironMg: 1.13,
            vitaminCMg: 18.2,
        },
    },
    {
        name: 'Sesame seeds',
        fdcId: 170150,
        diet: 'plant',
        description: 'Seeds, sesame seeds, whole, dried',
        per100g: {
            kcal: 573,
            proteinG: 17.73,
            carbsG: 23.45,
            fatG: 49.67,
            fibreG: 11.8,
            sugarG: 0.3,
            satFatG: 6.957,
            calciumMg: 975,
            ironMg: 14.55,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Dried figs',
        fdcId: 174665,
        diet: 'plant',
        description: 'Figs, dried, uncooked',
        per100g: {
            kcal: 249,
            proteinG: 3.3,
            carbsG: 63.87,
            fatG: 0.93,
            fibreG: 9.8,
            sugarG: 47.92,
            satFatG: 0.144,
            calciumMg: 162,
            ironMg: 2.03,
            vitaminCMg: 1.2,
        },
    },
    {
        name: 'Hemp seeds',
        fdcId: 170148,
        diet: 'plant',
        description: 'Seeds, hemp seed, hulled',
        per100g: {
            kcal: 553,
            proteinG: 31.56,
            carbsG: 8.67,
            fatG: 48.75,
            fibreG: 4,
            sugarG: 1.5,
            satFatG: 4.6,
            calciumMg: 70,
            ironMg: 7.95,
            vitaminCMg: 0.5,
        },
    },
    {
        name: 'Wheat germ',
        fdcId: 168892,
        diet: 'plant',
        description: 'Wheat germ, crude',
        per100g: {
            kcal: 360,
            proteinG: 23.15,
            carbsG: 51.8,
            fatG: 9.72,
            fibreG: 13.2,
            satFatG: 1.665,
            calciumMg: 39,
            ironMg: 6.26,
            vitaminCMg: 0,
        },
    },
    {
        name: 'Cashews',
        fdcId: 170162,
        diet: 'plant',
        description: 'Nuts, cashew nuts, raw',
        per100g: {
            kcal: 553,
            proteinG: 18.22,
            carbsG: 30.19,
            fatG: 43.85,
            fibreG: 3.3,
            sugarG: 5.91,
            satFatG: 7.783,
            calciumMg: 37,
            ironMg: 6.68,
            vitaminCMg: 0.5,
        },
    },
];

const BY_ID = new Map(
    [...BROWSE_FOODS, ...RICH_FOODS].map((food) => [food.fdcId, food]),
);

export type FoodTag =
    | 'plant-based'
    | 'vegetarian'
    | 'high-protein'
    | 'high-fibre'
    | 'low-carb'
    | RichTag;

type RichTag = 'plant-iron' | 'plant-calcium' | 'plant-zinc';

const kcalShare = (grams: number | null | undefined, kcal: number | null) =>
    grams && kcal ? (grams * 4) / kcal : 0;

/**
 * The browse filters, as a shop's: by diet, then by what 100 g holds.
 * High protein: at least 8 g and a fifth of its calories; high fibre: a
 * fifth of the daily 28 g (the FDA's "high in"); low carb: 5 g at most.
 */
export const FOOD_TAGS: {
    id: Exclude<FoodTag, RichTag>;
    label: string;
    has: (food: BrowseFood) => boolean;
}[] = [
    {
        id: 'plant-based',
        label: 'Plant-based',
        has: ({ diet }) => diet === 'plant',
    },
    {
        id: 'vegetarian',
        label: 'Vegetarian',
        has: ({ diet }) => diet !== 'meat',
    },
    {
        id: 'high-protein',
        label: 'High protein',
        has: ({ per100g }) =>
            (per100g.proteinG ?? 0) >= 8 &&
            kcalShare(per100g.proteinG, per100g.kcal) >= 0.2,
    },
    {
        id: 'high-fibre',
        label: 'High fibre',
        has: ({ per100g }) =>
            (per100g.fibreG ?? 0) >= FIBER_DAILY_VALUE_GRAMS * 0.2,
    },
    {
        id: 'low-carb',
        label: 'Low carb',
        has: ({ per100g }) => (per100g.carbsG ?? Infinity) <= 5,
    },
];

/**
 * Plant foods rich in a mineral vegans are told to watch, as one tag each:
 * Key nutrients' plant-based "Foods rich in" list, richest per serving
 * first (one at a time, since each is its own order).
 */
export const RICH_TAGS: {
    id: RichTag;
    label: string;
    nutrient: 'ironPer100g' | 'calciumPer100g' | 'zincPer100g';
}[] = [
    { id: 'plant-iron', label: 'Plant-based iron', nutrient: 'ironPer100g' },
    {
        id: 'plant-calcium',
        label: 'Plant-based calcium',
        nutrient: 'calciumPer100g',
    },
    { id: 'plant-zinc', label: 'Plant-based zinc', nutrient: 'zincPer100g' },
];

export const isRichTag = (tag: FoodTag): tag is RichTag =>
    RICH_TAGS.some(({ id }) => id === tag);

/** A browsed food, with what a serving gives of a chosen mineral. */
export type BrowsedFood = FoodSearchResult & {
    rich?: { amount: number; unit: string; name: string; serving: string };
};

/**
 * The foods to browse with every chosen tag (all of them with none). With
 * a mineral's tag, its rich plant foods, the most a serving gives first.
 */
export function browseFoods(tags: readonly FoodTag[] = []): BrowsedFood[] {
    const filters = FOOD_TAGS.filter(({ id }) => tags.includes(id));
    const richTag = RICH_TAGS.find(({ id }) => tags.includes(id));
    const foods: BrowsedFood[] = richTag
        ? richFoods(richTag.nutrient)
        : BROWSE_FOODS;
    return foods.filter((food) =>
        filters.every(({ has }) => has(BY_ID.get(food.fdcId)!)),
    );
}

function richFoods(nutrient: (typeof RICH_TAGS)[number]['nutrient']) {
    const { name, unit } = nutrientFacts(nutrient);
    return [...NUTRIENT_FOODS[nutrient].plant]
        .sort((a, b) => perServing(b) - perServing(a))
        .map((food) => ({
            ...BY_ID.get(food.fdcId)!,
            name: food.name,
            rich: {
                amount: perServing(food),
                unit,
                name,
                serving: food.serving,
            },
        }));
}

/** An everyday food by its name here ("Oats"), for the sample recipes. */
export function everydayFood(name: string): FoodSearchResult {
    const food = [...BROWSE_FOODS, ...RICH_FOODS].find(
        (candidate) => candidate.name === name,
    );
    if (!food) throw new Error(`No everyday food named ${name}.`);
    return food;
}
