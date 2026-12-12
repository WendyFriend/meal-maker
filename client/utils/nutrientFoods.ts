import {
    FIBER_DAILY_VALUE_GRAMS,
    MICRONUTRIENTS,
    type MicronutrientKey,
} from '../../shared/micronutrients';
import { MICRONUTRIENT_INFORMATION } from '../meal-generator/components/micronutrientInformation';

/** A nutrient on Key nutrients: fibre, or a vitamin or mineral. */
export type NutrientId = MicronutrientKey | 'fibre';

/**
 * A food rich in a nutrient: its USDA SR Legacy food (also its picture),
 * an everyday serving of it (from USDA's portions, as nutrition fact
 * sheets list foods) and how much of the nutrient 100 g holds, in the
 * nutrient's unit.
 */
export type NutrientFood = {
    name: string;
    fdcId: number;
    /** "1 handful", "½ cup", "1 serve". */
    serving: string;
    grams: number;
    per100g: number;
};

/** How much of the nutrient one serving gives. */
export const perServing = ({ grams, per100g }: NutrientFood) =>
    (per100g * grams) / 100;

type NutrientFoods = {
    plant: NutrientFood[];
    animal: NutrientFood[];
    /** Said under a group whose foods are few or weak. */
    plantNote?: string;
    animalNote?: string;
};

export const NUTRIENT_FOODS_SOURCE = 'https://fdc.nal.usda.gov/';

/** A nutrient's name, unit, Daily Value and what it does. */
export function nutrientFacts(id: NutrientId) {
    if (id === 'fibre')
        return {
            label: 'Fibre',
            name: 'fibre',
            unit: 'g',
            dailyValue: FIBER_DAILY_VALUE_GRAMS,
            benefit: 'Keeps digestion regular and you full for longer.',
            source: undefined,
        };
    const { label, unit, dailyValue } = MICRONUTRIENTS.find(
        ({ key }) => key === id,
    )!;
    const { name, benefit, source } = MICRONUTRIENT_INFORMATION[id];
    // "Folate (DFE)" reads as "Folate" in a title.
    return {
        label: label.replace(/ \(.*\)$/, ''),
        name,
        unit,
        dailyValue,
        benefit,
        source,
    };
}

/**
 * Everyday foods richest in each nutrient per serving, plant-based and
 * animal-based, from USDA FoodData Central (SR Legacy), most first, as
 * NIH's and the Dietary Guidelines' food source lists rank them: per
 * 100 g flatters what is eaten a spoonful at a time. Chosen by hand among
 * common foods, so a list reads as a shopping list rather than a
 * database ranking.
 */
export const NUTRIENT_FOODS: Record<NutrientId, NutrientFoods> = {
    calciumPer100g: {
        plant: [
            {
                name: 'Tofu, firm',
                fdcId: 172475,
                serving: '¼ block',
                grams: 81,
                per100g: 683,
            },
            {
                name: 'Soy milk, fortified',
                fdcId: 172456,
                serving: '1 cup',
                grams: 243,
                per100g: 123,
            },
            {
                name: 'Chia seeds',
                fdcId: 170554,
                serving: '2 tbsp',
                grams: 24,
                per100g: 631,
            },
            {
                name: 'Sesame seeds',
                fdcId: 170150,
                serving: '1 tbsp',
                grams: 9,
                per100g: 975,
            },
            {
                name: 'Almonds',
                fdcId: 170567,
                serving: '1 handful',
                grams: 28,
                per100g: 269,
            },
        ],
        animal: [
            {
                name: 'Sardines, canned',
                fdcId: 175139,
                serving: '1 can',
                grams: 92,
                per100g: 382,
            },
            {
                name: 'Yogurt, plain',
                fdcId: 170886,
                serving: '1 tub',
                grams: 170,
                per100g: 183,
            },
            {
                name: 'Milk',
                fdcId: 171265,
                serving: '1 cup',
                grams: 244,
                per100g: 113,
            },
            {
                name: 'Swiss cheese',
                fdcId: 171251,
                serving: '1 slice',
                grams: 28,
                per100g: 890,
            },
            {
                name: 'Salmon, canned with bones',
                fdcId: 175175,
                serving: '1 serve',
                grams: 85,
                per100g: 283,
            },
        ],
    },
    ironPer100g: {
        plant: [
            {
                name: 'Soybeans, cooked',
                fdcId: 174271,
                serving: '½ cup',
                grams: 86,
                per100g: 5.14,
            },
            {
                name: 'Dark chocolate',
                fdcId: 170273,
                serving: '3 squares',
                grams: 28,
                per100g: 11.9,
            },
            {
                name: 'White beans, cooked',
                fdcId: 175203,
                serving: '½ cup',
                grams: 90,
                per100g: 3.7,
            },
            {
                name: 'Lentils, cooked',
                fdcId: 172421,
                serving: '½ cup',
                grams: 99,
                per100g: 3.33,
            },
            {
                name: 'Quinoa, cooked',
                fdcId: 168917,
                serving: '1 cup',
                grams: 185,
                per100g: 1.49,
            },
        ],
        animal: [
            {
                name: 'Oysters',
                fdcId: 174250,
                serving: '6 oysters',
                grams: 150,
                per100g: 9.2,
            },
            {
                name: 'Chicken liver',
                fdcId: 171061,
                serving: '1 serve',
                grams: 85,
                per100g: 11.63,
            },
            {
                name: 'Mussels',
                fdcId: 174217,
                serving: '1 serve',
                grams: 85,
                per100g: 6.72,
            },
            {
                name: 'Beef liver',
                fdcId: 168626,
                serving: '1 serve',
                grams: 85,
                per100g: 6.54,
            },
            {
                name: 'Sardines, canned',
                fdcId: 175139,
                serving: '1 can',
                grams: 92,
                per100g: 2.92,
            },
        ],
    },
    magnesiumPer100g: {
        plant: [
            {
                name: 'Hemp seeds',
                fdcId: 170148,
                serving: '3 tbsp',
                grams: 30,
                per100g: 700,
            },
            {
                name: 'Pumpkin seeds',
                fdcId: 170556,
                serving: '1 handful',
                grams: 28,
                per100g: 592,
            },
            {
                name: 'Quinoa, cooked',
                fdcId: 168917,
                serving: '1 cup',
                grams: 185,
                per100g: 64,
            },
            {
                name: 'Sunflower seeds',
                fdcId: 170562,
                serving: '1 handful',
                grams: 28,
                per100g: 325,
            },
            {
                name: 'Brazil nuts',
                fdcId: 170569,
                serving: '1 nut',
                grams: 5,
                per100g: 376,
            },
        ],
        animal: [
            {
                name: 'Mackerel',
                fdcId: 175120,
                serving: '1 fillet',
                grams: 85,
                per100g: 97,
            },
            {
                name: 'Oysters',
                fdcId: 174250,
                serving: '6 oysters',
                grams: 150,
                per100g: 44,
            },
            {
                name: 'King crab',
                fdcId: 174202,
                serving: '1 serve',
                grams: 85,
                per100g: 63,
            },
            {
                name: 'Sardines, canned',
                fdcId: 175139,
                serving: '1 can',
                grams: 92,
                per100g: 39,
            },
            {
                name: 'Cod',
                fdcId: 171956,
                serving: '1 fillet',
                grams: 85,
                per100g: 42,
            },
        ],
        animalNote: 'Animal foods hold less magnesium than seeds and nuts.',
    },
    zincPer100g: {
        plant: [
            {
                name: 'Hemp seeds',
                fdcId: 170148,
                serving: '3 tbsp',
                grams: 30,
                per100g: 9.9,
            },
            {
                name: 'Pumpkin seeds',
                fdcId: 170556,
                serving: '1 handful',
                grams: 28,
                per100g: 7.81,
            },
            {
                name: 'Quinoa, cooked',
                fdcId: 168917,
                serving: '1 cup',
                grams: 185,
                per100g: 1.09,
            },
            {
                name: 'Wheat germ',
                fdcId: 168892,
                serving: '2 tbsp',
                grams: 14,
                per100g: 12.29,
            },
            {
                name: 'Cashews',
                fdcId: 170162,
                serving: '1 handful',
                grams: 28,
                per100g: 5.78,
            },
        ],
        animal: [
            {
                name: 'Oysters',
                fdcId: 174250,
                serving: '6 oysters',
                grams: 150,
                per100g: 33.24,
            },
            {
                name: 'Beef chuck',
                fdcId: 170615,
                serving: '1 serve',
                grams: 85,
                per100g: 7.79,
            },
            {
                name: 'King crab',
                fdcId: 174202,
                serving: '1 serve',
                grams: 85,
                per100g: 7.62,
            },
            {
                name: 'Beef mince',
                fdcId: 174033,
                serving: '1 serve',
                grams: 85,
                per100g: 6.2,
            },
            {
                name: 'Lamb mince',
                fdcId: 172544,
                serving: '1 serve',
                grams: 85,
                per100g: 4.67,
            },
        ],
    },
    seleniumPer100g: {
        plant: [
            {
                name: 'Brazil nuts',
                fdcId: 170569,
                serving: '1 nut',
                grams: 5,
                per100g: 1917,
            },
            {
                name: 'Mushrooms',
                fdcId: 168434,
                serving: '1 cup',
                grams: 72,
                per100g: 26,
            },
            {
                name: 'Sunflower seeds',
                fdcId: 170562,
                serving: '1 handful',
                grams: 28,
                per100g: 53,
            },
            {
                name: 'Tofu, firm',
                fdcId: 172475,
                serving: '¼ block',
                grams: 81,
                per100g: 17.4,
            },
            {
                name: 'Chia seeds',
                fdcId: 170554,
                serving: '2 tbsp',
                grams: 24,
                per100g: 55.2,
            },
        ],
        animal: [
            {
                name: 'Oysters',
                fdcId: 174250,
                serving: '6 oysters',
                grams: 150,
                per100g: 154,
            },
            {
                name: 'Mussels',
                fdcId: 174217,
                serving: '1 serve',
                grams: 85,
                per100g: 89.6,
            },
            {
                name: 'Chicken liver',
                fdcId: 171061,
                serving: '1 serve',
                grams: 85,
                per100g: 82.4,
            },
            {
                name: 'Tuna, canned',
                fdcId: 173709,
                serving: '1 small can',
                grams: 85,
                per100g: 70.6,
            },
            {
                name: 'Sardines, canned',
                fdcId: 175139,
                serving: '1 can',
                grams: 92,
                per100g: 52.7,
            },
        ],
        plantNote:
            'Brazil nuts are so rich that four a day is the most to eat.',
    },
    folatePer100g: {
        plant: [
            {
                name: 'Edamame',
                fdcId: 168411,
                serving: '½ cup',
                grams: 78,
                per100g: 311,
            },
            {
                name: 'Lentils, cooked',
                fdcId: 172421,
                serving: '½ cup',
                grams: 99,
                per100g: 181,
            },
            {
                name: 'Chickpeas, cooked',
                fdcId: 173757,
                serving: '½ cup',
                grams: 82,
                per100g: 172,
            },
            {
                name: 'Black beans, cooked',
                fdcId: 173735,
                serving: '½ cup',
                grams: 86,
                per100g: 149,
            },
            {
                name: 'Avocado',
                fdcId: 171705,
                serving: '½ avocado',
                grams: 100,
                per100g: 81,
            },
        ],
        animal: [
            {
                name: 'Chicken liver',
                fdcId: 171061,
                serving: '1 serve',
                grams: 85,
                per100g: 578,
            },
            {
                name: 'Beef liver',
                fdcId: 168626,
                serving: '1 serve',
                grams: 85,
                per100g: 253,
            },
            {
                name: 'Mussels',
                fdcId: 174217,
                serving: '1 serve',
                grams: 85,
                per100g: 76,
            },
            {
                name: 'King crab',
                fdcId: 174202,
                serving: '1 serve',
                grams: 85,
                per100g: 51,
            },
            {
                name: 'Eggs',
                fdcId: 173424,
                serving: '1 egg',
                grams: 50,
                per100g: 44,
            },
        ],
    },
    vitaminCPer100g: {
        plant: [
            {
                name: 'Guava',
                fdcId: 173044,
                serving: '1 guava',
                grams: 55,
                per100g: 228.3,
            },
            {
                name: 'Strawberries',
                fdcId: 167762,
                serving: '1 cup',
                grams: 152,
                per100g: 58.8,
            },
            {
                name: 'Broccoli',
                fdcId: 170379,
                serving: '1 cup',
                grams: 91,
                per100g: 89.2,
            },
            {
                name: 'Red capsicum',
                fdcId: 170108,
                serving: '½ capsicum',
                grams: 60,
                per100g: 127.7,
            },
            {
                name: 'Orange',
                fdcId: 169097,
                serving: '1 orange',
                grams: 131,
                per100g: 53.2,
            },
        ],
        animal: [
            {
                name: 'Chicken liver',
                fdcId: 171061,
                serving: '1 serve',
                grams: 85,
                per100g: 27.9,
            },
            {
                name: 'Oysters',
                fdcId: 174250,
                serving: '6 oysters',
                grams: 150,
                per100g: 12.8,
            },
            {
                name: 'Clams',
                fdcId: 171975,
                serving: '1 serve',
                grams: 85,
                per100g: 22.1,
            },
            {
                name: 'Mussels',
                fdcId: 174217,
                serving: '1 serve',
                grams: 85,
                per100g: 13.6,
            },
        ],
        animalNote:
            'Animal foods have little vitamin C: fruit and vegetables are the best sources.',
    },
    vitaminB12Per100g: {
        plant: [
            {
                name: 'Soy milk, fortified',
                fdcId: 172456,
                serving: '1 cup',
                grams: 243,
                per100g: 0.85,
            },
            {
                name: 'Fortified breakfast cereal',
                fdcId: 173888,
                serving: '¾ cup',
                grams: 30,
                per100g: 5,
            },
        ],
        animal: [
            {
                name: 'Clams',
                fdcId: 171975,
                serving: '1 serve',
                grams: 85,
                per100g: 98.89,
            },
            {
                name: 'Beef liver',
                fdcId: 168626,
                serving: '1 serve',
                grams: 85,
                per100g: 70.58,
            },
            {
                name: 'Oysters',
                fdcId: 174250,
                serving: '6 oysters',
                grams: 150,
                per100g: 28.8,
            },
            {
                name: 'Mussels',
                fdcId: 174217,
                serving: '1 serve',
                grams: 85,
                per100g: 24,
            },
            {
                name: 'Mackerel',
                fdcId: 175120,
                serving: '1 fillet',
                grams: 85,
                per100g: 19,
            },
        ],
        plantNote:
            'Only fortified plant foods have B12, and amounts vary: check the label.',
    },
    cholinePer100g: {
        plant: [
            {
                name: 'Soy milk, fortified',
                fdcId: 172456,
                serving: '1 cup',
                grams: 243,
                per100g: 23.6,
            },
            {
                name: 'Edamame',
                fdcId: 168411,
                serving: '½ cup',
                grams: 78,
                per100g: 56.3,
            },
            {
                name: 'Quinoa, cooked',
                fdcId: 168917,
                serving: '1 cup',
                grams: 185,
                per100g: 23,
            },
            {
                name: 'Soybeans, cooked',
                fdcId: 174271,
                serving: '½ cup',
                grams: 86,
                per100g: 47.5,
            },
            {
                name: 'Chickpeas, cooked',
                fdcId: 173757,
                serving: '½ cup',
                grams: 82,
                per100g: 42.8,
            },
        ],
        animal: [
            {
                name: 'Beef liver',
                fdcId: 168626,
                serving: '1 serve',
                grams: 85,
                per100g: 426,
            },
            {
                name: 'Chicken liver',
                fdcId: 171061,
                serving: '1 serve',
                grams: 85,
                per100g: 290,
            },
            {
                name: 'Eggs',
                fdcId: 173424,
                serving: '1 egg',
                grams: 50,
                per100g: 293.8,
            },
            {
                name: 'Beef chuck',
                fdcId: 170615,
                serving: '1 serve',
                grams: 85,
                per100g: 127.1,
            },
            {
                name: 'Salmon',
                fdcId: 175168,
                serving: '1 fillet',
                grams: 85,
                per100g: 90.5,
            },
        ],
    },
    fibre: {
        plant: [
            {
                name: 'Chia seeds',
                fdcId: 170554,
                serving: '2 tbsp',
                grams: 24,
                per100g: 34.4,
            },
            {
                name: 'Lentils, cooked',
                fdcId: 172421,
                serving: '½ cup',
                grams: 99,
                per100g: 7.9,
            },
            {
                name: 'Black beans, cooked',
                fdcId: 173735,
                serving: '½ cup',
                grams: 86,
                per100g: 8.7,
            },
            {
                name: 'Avocado',
                fdcId: 171705,
                serving: '½ avocado',
                grams: 100,
                per100g: 6.7,
            },
            {
                name: 'Chickpeas, cooked',
                fdcId: 173757,
                serving: '½ cup',
                grams: 82,
                per100g: 7.6,
            },
        ],
        animal: [],
        animalNote: 'Animal foods have no fibre.',
    },
};
