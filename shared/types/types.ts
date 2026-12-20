import type {
    MicronutrientKey,
    MicronutrientValues,
} from '../micronutrients.js';
import type { Diet } from '../diets.js';
import type { Seasoning } from './recipe.js';

export type IngredientInfo = MicronutrientValues & {
    preparationTips?: string[];
    name: string;
    // The Nutrition Lab's name for the matched food; shown in nutrition details.
    resolvedName?: string;
    caloriesPer100g?: number;
    proteinPer100g?: number;
    carbohydratePer100g?: number;
    fatPer100g?: number;
    sugarPer100g?: number;
    saturatedFatPer100g?: number;
    /** Nutrition Lab's (USDA's) fat kinds, from a looked-up food only. */
    monounsaturatedFatPer100g?: number;
    polyunsaturatedFatPer100g?: number;
    fiberPer100g?: number;
    /**
     * Grams in one serving, for a food counted in servings (a bread roll
     * from a batch recipe). Nutrition stays per 100 g.
     */
    servingWeight?: number;
    /** The user's own photo (a saved food or recipe), used as its picture. */
    photoUrl?: string;
    /** Every photo of a saved food, the cover (`photoUrl`) included. */
    photoUrls?: string[];
    /** Optional captions, by photo URL. */
    photoCaptions?: Record<string, string>;
};

/**
 * A recipe's or saved food's own photos: `photoUrl` is the cover, shown as
 * its picture everywhere; `photoUrls` lists every photo, cover included;
 * `photoCaptions` holds the optional captions, by photo URL.
 */
export type PhotoSet = {
    photoUrl?: string;
    photoUrls?: string[];
    photoCaptions?: Record<string, string>;
};

/** Per-100g values read from a photographed nutrition label. */
export type NutritionLabelScan = {
    // Only what the label prints; a missing field is unknown, not zero.
    nutrition: Partial<
        Pick<
            IngredientInfo,
            | 'caloriesPer100g'
            | 'proteinPer100g'
            | 'carbohydratePer100g'
            | 'fatPer100g'
            | 'sugarPer100g'
            | 'saturatedFatPer100g'
            | 'fiberPer100g'
            | MicronutrientKey
        >
    >;
    // Drinks are labelled per 100 mL.
    basis: '100g' | '100mL';
    // One serving as printed ("1 pouch (90 g)"), in grams (or mL).
    servingGrams?: number;
    // The food, when Nutrition Lab could tell from the label.
    name?: string;
    // Things to check, such as numbers that don't add up.
    warnings: string[];
};

export type UserIngredient = MicronutrientValues & {
    preparationTips?: string[];
    ingredientId: string; // database id
    name: string;
    caloriesPer100g: number;
    proteinPer100g: number;
    carbohydratePer100g: number;
    fatPer100g: number;
    sugarPer100g?: number;
    saturatedFatPer100g?: number;
    /** Nutrition Lab's (USDA's) fat kinds, from a looked-up food only. */
    monounsaturatedFatPer100g?: number;
    polyunsaturatedFatPer100g?: number;
    fiberPer100g?: number;
    servingWeight?: number;
    photoUrl?: string;
    photoUrls?: string[];
    photoCaptions?: Record<string, string>;
};

export type GenerateMealRequest = {
    ingredients: IngredientInfo[];
    requirements: MealRequirements;
};

export type GenerateMealResponse = {
    mealName: string;
    ingredients: MealIngredient[];
    instructions: string[];
    /** A saved recipe's notes and step photos (see `Recipe`). */
    notes?: string;
    stepPhotos?: string[][];
    seasonings?: Seasoning[];
};

export type UnresolvedIngredient = {
    name: string;
    reason: 'not_found' | 'missing_nutrition';
};

export type MealRequirements = {
    calories?: number;
    proteinGrams?: number;
    proteinPercentage?: number;
    preferences?: MealPreference[];
    /** The user's diet from Profile, applied to every meal. */
    dietary?: Diet[];
};

export type MealPreference =
    'high-protein' | 'under-25-minutes' | 'plant-based' | 'low-carb';

export type IngredientNutrition = MicronutrientValues & {
    preparationTips?: string[];
    name: string;
    resolvedName?: string;
    caloriesPer100g: number;
    proteinPer100g: number;
    carbohydratePer100g: number;
    fatPer100g: number;
    sugarPer100g?: number;
    saturatedFatPer100g?: number;
    /** Nutrition Lab's (USDA's) fat kinds, from a looked-up food only. */
    monounsaturatedFatPer100g?: number;
    polyunsaturatedFatPer100g?: number;
    fiberPer100g?: number;
};

export type MealIngredient = IngredientNutrition & {
    weight: number;
    /** Set on ingredients from Nutrition Lab generation, which carry their own food data. */
    thumbnailSource?: 'nutrition-lab';
    /** The name was entered without reliable macro data; numeric placeholders are not nutrition values. */
    nutritionUnavailable?: true;
    /**
     * A recipe added as one food (a bread roll from a batch): grams in one
     * serving. Its amount is shown and entered in servings; `weight` stays
     * the grams eaten, so nutrition is unchanged.
     */
    servingWeight?: number;
    /**
     * A recipe food weighed in grams instead (its unit pill tapped, or
     * "200 g buns" typed): `servingWeight` is kept for its sheet's "Per
     * serving" and to switch back.
     */
    inGrams?: true;
    /**
     * Grams in one piece, for a food entered as a count ("2 walnuts"): its
     * amount is shown and entered in pieces; `weight` stays grams.
     */
    pieceWeight?: number;
    /** The saved food's or recipe's photo, as its picture. */
    photoUrl?: string;
};
