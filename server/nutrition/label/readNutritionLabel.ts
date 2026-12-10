import { askVisionJson } from '../../ai/vision.js';
import { MICRONUTRIENTS } from '../../../shared/micronutrients.js';
import type { NutritionLabelScan } from '../../../shared/types/types.js';
import { readNutritionLabelRemote } from '../mealmaker/client.js';
import type {
    MealMakerLabelAmount,
    MealMakerLabelResponse,
} from '../mealmaker/types.js';
import { imageFromRequest } from '../photo/imageFromRequest.js';
import { photoFailure, retryOnce } from '../photo/photoFailure.js';

type LabelField = keyof NutritionLabelScan['nutrition'];

const KJ_PER_KCAL = 4.184;

type Unit = 'g' | 'mg' | 'µg';

// The label's own rows, which win over Nutrition Lab's `ingredient`.
const LABEL_ROWS: [LabelField, string, unit: Unit][] = [
    ['proteinPer100g', 'protein', 'g'],
    ['carbohydratePer100g', 'carbohydrate', 'g'],
    ['fatPer100g', 'fatTotal', 'g'],
    ['saturatedFatPer100g', 'saturated', 'g'],
    ['sugarPer100g', 'sugars', 'g'],
    ['fiberPer100g', 'fibre', 'g'],
    ['calciumPer100g', 'calcium', 'mg'],
];

const FIELDS: LabelField[] = [
    'caloriesPer100g',
    ...LABEL_ROWS.slice(0, 6).map(([field]) => field),
    ...MICRONUTRIENTS.map(({ key }) => key),
];

const GRAMS: Record<Unit, number> = { g: 1, mg: 1e-3, µg: 1e-6 };

/** "μg", "mcg" and "ug" are all micrograms; marks after it ("mg*") go. */
function unitOf(printed: string | null | undefined): Unit | undefined {
    const unit = printed
        ?.trim()
        .toLowerCase()
        .match(/^(mg|g|µg|μg|mcg|ug)(?![a-z])/)?.[1];
    if (unit === 'g' || unit === 'mg') return unit;
    return unit ? 'µg' : undefined;
}

// A micronutrient printed under the label's other rows ("Vitamin B12").
const OTHER_ROWS = new Map(
    MICRONUTRIENTS.map(({ key, unit }) => [
        key.replace(/Per100g$/, '').toLowerCase(),
        [key, unit === 'mg' ? 'mg' : 'µg'] as [LabelField, Unit],
    ]),
);

function amount(value: unknown): number | undefined {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0
        ? Math.round(value * 100) / 100
        : undefined;
}

/** A label cell in the wanted unit; weights convert, anything else is unread. */
function cell(row: MealMakerLabelAmount | null | undefined, unit: Unit) {
    const value = amount(row?.value);
    if (value === undefined) return undefined;
    const printed = row?.unit ? unitOf(row.unit) : unit;
    if (!printed) return undefined;
    return amount((value * GRAMS[printed]) / GRAMS[unit]);
}

/**
 * The grams (or mL) in a printed serving size: "1 pouch (90 g)" is 90,
 * "2/3 cup (55g)" 55. The last weight wins, as labels put it in brackets.
 */
export function servingGrams(servingSize: string | null | undefined) {
    const weights = [
        ...(servingSize ?? '').matchAll(/(\d+(?:[.,]\d+)?)\s*(?:g|ml)\b/gi),
    ];
    const grams = Number(weights.at(-1)?.[1].replace(',', '.'));
    return grams > 0 && grams < 5000 ? grams : undefined;
}

/**
 * Nutrition Lab's label reading as per-100g ingredient values. What the
 * label prints per 100 wins (its `ingredient` can differ: 131 mg calcium
 * where the pack says 188); `ingredient` fills what the label left out.
 * Values the label does not print stay out, never zero.
 */
export function labelScanFromResponse(
    response: MealMakerLabelResponse,
): NutritionLabelScan {
    const per100 = response.per100 ?? {};
    const perServing = response.perServing ?? {};
    const serving = servingGrams(response.servingSize);
    // A row read only per serving, scaled to 100 g by the printed serving.
    const printed = (
        row100: MealMakerLabelAmount | null | undefined,
        rowServing: MealMakerLabelAmount | null | undefined,
        unit: Unit,
    ) => {
        const value = cell(row100, unit);
        if (value !== undefined || serving === undefined) return value;
        const perServingValue = cell(rowServing, unit);
        return perServingValue === undefined
            ? undefined
            : amount((perServingValue * 100) / serving);
    };
    const caloriesInKj = per100.calories?.unit?.toLowerCase() === 'kj';
    const kcal = caloriesInKj ? undefined : amount(per100.calories?.value);
    const kj = amount(
        (caloriesInKj ? per100.calories : per100.energyKj)?.value,
    );
    const fromLabel: NutritionLabelScan['nutrition'] = {
        caloriesPer100g:
            kcal ??
            (kj === undefined ? undefined : Math.round(kj / KJ_PER_KCAL)),
        ...Object.fromEntries(
            LABEL_ROWS.map(([field, row, unit]) => [
                field,
                printed(per100[row], perServing[row], unit),
            ]),
        ),
    };
    for (const row of response.other ?? []) {
        const match = OTHER_ROWS.get(
            (row?.name ?? '').toLowerCase().replace(/[^a-z0-9]/g, ''),
        );
        if (match && fromLabel[match[0]] === undefined)
            fromLabel[match[0]] = printed(row.per100, row.perServing, match[1]);
    }
    const ingredient = response.ingredient ?? {};
    const nested = ingredient.micronutrientsPer100g ?? {};
    const nutrition: NutritionLabelScan['nutrition'] = {};
    for (const field of FIELDS) {
        const value =
            fromLabel[field] ??
            amount(ingredient[field]) ??
            amount(nested[field.replace(/Per100g$/, '')]);
        if (value !== undefined) nutrition[field] = value;
    }
    const name =
        typeof ingredient.name === 'string' ? ingredient.name.trim() : '';
    return {
        nutrition,
        basis: response.basis === '100mL' ? '100mL' : '100g',
        ...(serving !== undefined && { servingGrams: serving }),
        ...(name && { name: name.slice(0, 120) }),
        warnings: (response.warnings ?? []).filter(
            (warning) => typeof warning === 'string' && warning.trim(),
        ),
    };
}

const namePrompt = `You name the packaged food a nutrition label belongs to.
Reply with JSON only: { "name": string | null }
"name" is the food as a person would log it, 1 to 5 words, from the product
name printed on the pack, without the brand (for example "Rolled oats",
"Chicken noodle soup", "Oat milk"). Use null if the photo shows no name.`;

/** The food's name read off the pack, or nothing (never an error). */
async function nameOnPack(image: string): Promise<string | undefined> {
    try {
        const reply = await askVisionJson(
            namePrompt,
            'What food is this label for?',
            image,
        );
        const name =
            typeof reply === 'object' &&
            reply !== null &&
            'name' in reply &&
            typeof reply.name === 'string'
                ? reply.name.trim().replace(/\s+/g, ' ').slice(0, 60)
                : '';
        return name.length >= 2
            ? name[0].toUpperCase() + name.slice(1)
            : undefined;
    } catch {
        return undefined;
    }
}

// How long a finished label waits for its name before going without.
const NAME_GRACE_MS = 4000;

const unreadable = {
    status: 422,
    body: {
        message:
            'Couldn’t find a nutrition label. Try a closer, well-lit photo.',
    },
};

/** Reads a nutrition label photo with Nutrition Lab. */
export async function handleNutritionLabel(input: unknown) {
    const image = imageFromRequest(input);
    if (!image) {
        return {
            status: 400,
            body: { message: 'Provide a JPEG, PNG or WebP photo.' },
        };
    }
    const name =
        typeof input === 'object' &&
        input !== null &&
        'name' in input &&
        typeof input.name === 'string'
            ? input.name.trim().slice(0, 120) || undefined
            : undefined;
    // Without a typed name, the pack's own is read alongside the label.
    const naming = name ? undefined : nameOnPack(image);
    try {
        const response = await retryOnce(() =>
            readNutritionLabelRemote(image, name),
        );
        if (!response.labelFound) return unreadable;
        const scan = labelScanFromResponse(response);
        if (!Object.keys(scan.nutrition).length) return unreadable;
        if (naming && !scan.name) {
            let timer: ReturnType<typeof setTimeout> | undefined;
            const packName = await Promise.race([
                naming,
                new Promise<undefined>((resolve) => {
                    timer = setTimeout(() => resolve(undefined), NAME_GRACE_MS);
                }),
            ]);
            clearTimeout(timer);
            if (packName) scan.name = packName;
        }
        return { status: 200, body: scan };
    } catch (error) {
        return photoFailure(
            error,
            'Could not read the label. Please try again.',
        );
    }
}
