import { normalizeIngredientName } from './Ingredient';

/**
 * Everyday whole foods and their Nutrition Lab food (each checked to have
 * a picture), by the words that name them. A food named this way without
 * a food ID of its own (a chip, a typed ingredient) still gets its
 * picture; Meal Maker's Popular shelf is the first `POPULAR_FOODS`.
 * Earlier entries win, so "sweet potato" comes before "potato".
 */
const COMMON_FOODS: readonly { fdcId: number; names: readonly string[] }[] = [
    { fdcId: 171287, names: ['egg', 'eggs'] },
    { fdcId: 171077, names: ['chicken'] },
    { fdcId: 175167, names: ['salmon'] },
    { fdcId: 172475, names: ['tofu'] },
    {
        fdcId: 173756,
        names: ['chickpea', 'chickpeas', 'chick peas', 'garbanzo'],
    },
    { fdcId: 172420, names: ['lentil', 'lentils'] },
    { fdcId: 173734, names: ['black bean', 'black beans'] },
    { fdcId: 169703, names: ['brown rice'] },
    { fdcId: 173904, names: ['oat', 'oats', 'oatmeal', 'rolled oats'] },
    { fdcId: 168874, names: ['quinoa'] },
    { fdcId: 168482, names: ['sweet potato', 'sweet potatoes'] },
    { fdcId: 170026, names: ['potato', 'potatoes'] },
    { fdcId: 170000, names: ['onion', 'onions'] },
    { fdcId: 169230, names: ['garlic'] },
    { fdcId: 170457, names: ['tomato', 'tomatoes'] },
    {
        fdcId: 170427,
        names: ['bell pepper', 'bell peppers', 'capsicum'],
    },
    { fdcId: 170393, names: ['carrot', 'carrots'] },
    { fdcId: 170379, names: ['broccoli'] },
    { fdcId: 168462, names: ['spinach'] },
    { fdcId: 169251, names: ['mushroom', 'mushrooms'] },
    { fdcId: 171705, names: ['avocado', 'avocados'] },
    { fdcId: 169291, names: ['zucchini', 'courgette'] },
    { fdcId: 168421, names: ['kale'] },
    { fdcId: 167746, names: ['lemon', 'lemons'] },
    { fdcId: 170189, names: ['tahini', 'sesame paste'] },
    { fdcId: 168448, names: ['pumpkin'] },
    { fdcId: 171304, names: ['greek yogurt'] },
    { fdcId: 173944, names: ['banana', 'bananas'] },
];

/** Meal Maker's Popular shelf, in order: staples across protein, grains and vegetables. */
export const POPULAR_FOODS = [
    'Eggs',
    'Chicken breast',
    'Salmon',
    'Tofu',
    'Chickpeas',
    'Lentils',
    'Brown rice',
    'Oats',
    'Potatoes',
    'Sweet potato',
    'Broccoli',
    'Spinach',
    'Tomato',
    'Bell pepper',
    'Avocado',
] as const;

/**
 * The common food a name means, matched on whole words (so "eggplant"
 * never gets an egg), or nothing for a product made from it ("garlic
 * powder", "oat milk", "pumpkin seeds").
 */
export function commonFoodId(name: string): number | undefined {
    if (!foundIds.has(name)) foundIds.set(name, findCommonFood(name));
    return foundIds.get(name);
}

// Names repeat (every row and chip of a meal), and the answer never changes.
const foundIds = new Map<string, number | undefined>();

function findCommonFood(name: string) {
    const words = ` ${normalizeIngredientName(name).replace(/[^a-z0-9]+/g, ' ')} `;
    if (/ (oil|stock|broth|powder|flour|milk|seed|seeds|sauce) /.test(words))
        return undefined;
    return COMMON_FOODS.find(({ names }) =>
        names.some((food) => words.includes(` ${food} `)),
    )?.fdcId;
}
