/**
 * Typical grams in one of a countable food (edible part, medium size, from
 * USDA FoodData Central household portions), so "2 walnuts" or "1 apple"
 * can be typed instead of grams. Singular; plurals and spacing are ignored.
 */
const PIECE_GRAMS: Record<string, number> = {
    // Fruit
    apple: 182,
    apricot: 35,
    avocado: 150,
    banana: 118,
    cherry: 8,
    clementine: 74,
    date: 7,
    'medjool date': 24,
    'dried apricot': 8,
    'dried fig': 8,
    fig: 50,
    grape: 5,
    grapefruit: 246,
    kiwi: 69,
    kiwifruit: 69,
    lemon: 58,
    lime: 67,
    lychee: 10,
    mandarin: 88,
    mango: 200,
    nectarine: 142,
    orange: 131,
    passionfruit: 18,
    peach: 150,
    pear: 178,
    persimmon: 168,
    plum: 66,
    prune: 10,
    strawberry: 12,
    tangerine: 88,
    // Nuts and olives
    almond: 1.2,
    'brazil nut': 5,
    cashew: 1.6,
    chestnut: 8,
    hazelnut: 1.4,
    macadamia: 2.2,
    olive: 4,
    peanut: 1,
    pecan: 3,
    pistachio: 0.7,
    walnut: 4,
    // Eggs
    egg: 50,
    'quail egg': 9,
    // Vegetables
    artichoke: 128,
    beetroot: 82,
    'bell pepper': 119,
    'brussels sprout': 19,
    capsicum: 119,
    carrot: 61,
    'cherry tomato': 17,
    chili: 45,
    chilli: 45,
    corn: 90,
    'corn on the cob': 90,
    cucumber: 300,
    eggplant: 458,
    garlic: 3,
    'garlic clove': 3,
    jalapeno: 14,
    leek: 89,
    mushroom: 18,
    onion: 110,
    potato: 213,
    radish: 5,
    shallot: 30,
    'spring onion': 15,
    'sweet potato': 130,
    tomato: 123,
    turnip: 122,
    zucchini: 196,
    // Bread and bakery
    bagel: 105,
    bread: 28,
    'bread roll': 50,
    biscuit: 12,
    cookie: 15,
    cracker: 3,
    croissant: 57,
    crumpet: 55,
    'english muffin': 57,
    muffin: 113,
    naan: 90,
    pancake: 38,
    pita: 60,
    'rice cake': 9,
    toast: 28,
    tortilla: 45,
    waffle: 75,
    // Other
    'cheese slice': 21,
    marshmallow: 7,
};

/** One word, singular: "tomatoes", "peaches", "cherries", "walnuts". */
function singular(word: string) {
    if (word.length <= 3 || word.endsWith('ss')) return word;
    if (word.endsWith('ies')) return `${word.slice(0, -3)}y`;
    if (/(?:oes|ches|shes|xes)$/.test(word)) return word.slice(0, -2);
    return word.endsWith('s') ? word.slice(0, -1) : word;
}

function words(name: string) {
    return name
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter(Boolean)
        .map(singular);
}

const PIECES = new Map(
    Object.entries(PIECE_GRAMS).map(([name, grams]) => [
        words(name).join(''),
        grams,
    ]),
);

/**
 * Grams in one piece of a food, when it is counted in pieces: the whole name
 * ("Cherry tomatoes"), else its last word ("Green apple" is an apple). A
 * database description counts by its first part ("Apples, raw" is apples).
 */
export function pieceWeightOf(name: string): number | undefined {
    const food = words(name.split(',')[0]);
    return (
        PIECES.get(food.join('')) ??
        (food.length > 1 ? PIECES.get(food.at(-1)!) : undefined)
    );
}

/** What was typed with a food's name: grams, or how many pieces. */
export type TypedAmount = { grams: number } | { pieces: number };

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 };
const NUMBER = String.raw`\d+\/\d+|\d+(?:[.,]\d+)?|\d*[½¼¾]`;
const GRAMS = String.raw`g|gr|grams?`;
// Counts written out ("two walnuts", or a phone's dictation of "walnuts 2").
const COUNT_WORDS: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    half: 0.5,
};
const COUNT = `${NUMBER}|${Object.keys(COUNT_WORDS).join('|')}`;
const PIECE_UNITS = String.raw`pcs?|pieces?`;

function toNumber(text: string) {
    const word = COUNT_WORDS[text.toLowerCase()];
    if (word !== undefined) return word;
    const fraction = /^(\d*)([½¼¾])$/.exec(text);
    if (fraction) return Number(fraction[1] || 0) + FRACTIONS[fraction[2]];
    const [top, bottom] = text.split('/');
    return bottom
        ? Number(top) / Number(bottom)
        : Number(text.replace(',', '.'));
}

/**
 * Splits an amount off a typed ingredient: "10g walnuts" or "walnuts 10 g"
 * (grams), "2 walnuts", "walnuts 2", "walnuts x2", "two walnuts", "2 whole
 * walnuts", "½ avocado" or "an apple" (pieces, for foods counted in pieces).
 * Otherwise the name is as typed, so "5 spice powder" stays a name.
 */
export function parseTypedAmount(text: string): {
    name: string;
    amount?: TypedAmount;
} {
    const typed = text.trim().replace(/\s+/g, ' ');
    const gramsFirst = new RegExp(
        `^(${NUMBER}) ?(?:${GRAMS})\\.? (?:of )?([a-z].*)$`,
        'i',
    ).exec(typed);
    const gramsLast = new RegExp(
        `^(.+?) (${NUMBER}) ?(?:${GRAMS})\\.?$`,
        'i',
    ).exec(typed);
    const [grams, gramsName] = gramsFirst
        ? [gramsFirst[1], gramsFirst[2]]
        : gramsLast
          ? [gramsLast[2], gramsLast[1]]
          : [];
    if (grams && gramsName && toNumber(grams) > 0)
        return { name: gramsName, amount: { grams: toNumber(grams) } };

    const piecesFirst = new RegExp(
        `^(?:(${NUMBER}) ?(?:[x×] ?)?|(${COUNT}|an?) )(?:(?:whole|medium|large|small|slices?|pieces?|cloves?)(?: of)? )?([a-z].*)$`,
        'i',
    ).exec(typed);
    const piecesLast = new RegExp(
        `^([a-z].*?),? (?:[x×] ?)?(${COUNT})(?: ?(?:${PIECE_UNITS})\\.?)?$`,
        'i',
    ).exec(typed);
    const [count, name] = piecesFirst
        ? [piecesFirst[1] ?? piecesFirst[2], piecesFirst[3]]
        : piecesLast
          ? [piecesLast[2], piecesLast[1]]
          : [];
    if (count && name) {
        const pieces = /^an?$/i.test(count) ? 1 : toNumber(count);
        if (pieces > 0 && pieceWeightOf(name))
            return { name, amount: { pieces } };
    }
    return { name: typed };
}

/**
 * Grams for a typed amount of a food: as typed, or pieces × the food's piece
 * weight (servings, for a recipe food). Undefined when it can't be counted.
 */
export function typedGrams(
    amount: TypedAmount | undefined,
    food: { name: string; servingWeight?: number },
): { grams: number; pieceWeight?: number } | undefined {
    if (!amount) return undefined;
    if ('grams' in amount) return { grams: amount.grams };
    const unit = food.servingWeight ?? pieceWeightOf(food.name);
    if (!unit) return undefined;
    return {
        grams: Math.round(amount.pieces * unit * 10) / 10,
        ...(food.servingWeight === undefined && { pieceWeight: unit }),
    };
}

/**
 * A new ingredient with what was typed with it: "10g walnuts" weighs 10 g,
 * "2 walnuts" is two walnuts, shown and stepped in pieces.
 */
export function withTypedAmount<
    T extends { name: string; weight: number; servingWeight?: number },
>(ingredient: T, amount: TypedAmount | undefined): T {
    const typed = typedGrams(amount, ingredient);
    if (!typed) return ingredient;
    return {
        ...ingredient,
        weight: typed.grams,
        ...(typed.pieceWeight && { pieceWeight: typed.pieceWeight }),
        // "200 g buns" weighs a recipe food in grams.
        ...(amount &&
            'grams' in amount &&
            ingredient.servingWeight !== undefined && { inGrams: true }),
    };
}
