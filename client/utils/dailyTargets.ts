import { MICRONUTRIENTS } from '../../shared/micronutrients';
import type { NutrientId } from './nutrientFoods';

/**
 * What Key nutrients' percentages are measured against: the Recommended
 * Dietary Allowances (Adequate Intakes for fibre and choline) from the
 * National Academies' Dietary Reference Intakes, as NIH's Office of
 * Dietary Supplements lists them. For one adult once their sex and age
 * are chosen; until then, each is the higher of women's and men's aged
 * 19–50, so it suits any adult (calcium 1,000 mg). The person can change
 * any of them (`TargetOverrides`).
 */
export type Sex = 'female' | 'male';
export const AGE_GROUPS = ['19-30', '31-50', '51-70', '71+'] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];
export type TargetProfile = { sex: Sex; age: AgeGroup } | null;

export const DRI_SOURCE =
    'https://ods.od.nih.gov/HealthInformation/nutrientrecommendations.aspx';

/** "31–50", "71+". */
export const ageLabel = (age: AgeGroup) => age.replace('-', '–');

/** Saved as "female:31-50"; anything else is any adult. */
export function parseTargetProfile(value: unknown): TargetProfile {
    if (typeof value !== 'string') return null;
    const [sex, age] = value.split(':');
    return (sex === 'female' || sex === 'male') &&
        (AGE_GROUPS as readonly string[]).includes(age)
        ? { sex, age: age as AgeGroup }
        : null;
}

export const targetProfileValue = (profile: TargetProfile) =>
    profile ? `${profile.sex}:${profile.age}` : 'adult';

/**
 * Profile's short name for it: "Adults", "Woman, 31–50", and
 * "· Adjusted" when some numbers are the person's own.
 */
export const targetProfileName = (
    profile: TargetProfile,
    overrides: TargetOverrides = {},
) =>
    (profile
        ? `${profile.sex === 'female' ? 'Woman' : 'Man'}, ${ageLabel(profile.age)}`
        : 'Adults') + (Object.keys(overrides).length ? ' · Adjusted' : '');

/** Any adult's: the higher of women's and men's aged 19–50. */
const ADULT: Record<NutrientId, number> = {
    ironPer100g: 18,
    calciumPer100g: 1000,
    magnesiumPer100g: 420,
    zincPer100g: 11,
    seleniumPer100g: 55,
    folatePer100g: 400,
    vitaminCPer100g: 90,
    vitaminB12Per100g: 2.4,
    cholinePer100g: 550,
    fibre: 38,
};

/** Each nutrient's recommended daily intake for that adult (any adult's if none). */
export function dailyTargets(
    profile: TargetProfile,
): Record<NutrientId, number> {
    if (!profile) return ADULT;
    const female = profile.sex === 'female';
    const older = profile.age === '51-70' || profile.age === '71+';
    return {
        ironPer100g: female && !older ? 18 : 8,
        calciumPer100g:
            (female && older) || profile.age === '71+' ? 1200 : 1000,
        magnesiumPer100g:
            profile.age === '19-30' ? (female ? 310 : 400) : female ? 320 : 420,
        zincPer100g: female ? 8 : 11,
        seleniumPer100g: 55,
        folatePer100g: 400,
        vitaminCPer100g: female ? 75 : 90,
        vitaminB12Per100g: 2.4,
        cholinePer100g: female ? 425 : 550,
        fibre: female ? (older ? 21 : 25) : older ? 30 : 38,
    };
}

/** Key nutrients in their order there: fibre, then the vitamins and minerals. */
export const TARGET_NUTRIENTS: NutrientId[] = [
    'fibre',
    ...MICRONUTRIENTS.map(({ key }) => key),
];

/** The person's own numbers for some nutrients, in each one's unit. */
export type TargetOverrides = Partial<Record<NutrientId, number>>;

/** Saved as `{ ironPer100g: 15 }`; anything unknown or not positive is dropped. */
export function parseTargetOverrides(value: unknown): TargetOverrides {
    if (!value || typeof value !== 'object') return {};
    return Object.fromEntries(
        Object.entries(value).filter(
            ([id, amount]) =>
                (TARGET_NUTRIENTS as string[]).includes(id) &&
                typeof amount === 'number' &&
                Number.isFinite(amount) &&
                amount > 0,
        ),
    );
}

/**
 * What a nutrient's default is: its RDA, or for fibre and choline, which
 * have none, its Adequate Intake ("AI").
 */
export const targetSource = (id: NutrientId) =>
    id === 'fibre' || id === 'cholinePer100g' ? 'AI' : 'RDA';
