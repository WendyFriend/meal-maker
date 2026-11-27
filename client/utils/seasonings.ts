import type { Seasoning } from '../../shared/types/recipe';

/** Offered while editing, most used first. */
export const COMMON_SEASONINGS = [
    'Salt',
    'Black pepper',
    'Garlic powder',
    'Paprika',
    'Cumin',
    'Chili flakes',
    'Oregano',
    'Cinnamon',
    'Onion powder',
    'Smoked paprika',
    'Turmeric',
    'Coriander',
    'Ginger',
    'Thyme',
    'Rosemary',
    'Basil',
    'Parsley',
    'Dill',
    'Bay leaf',
    'Nutmeg',
    'Cayenne',
    'Curry powder',
    'Garam masala',
    'Italian seasoning',
    'Five spice',
    'Sesame seeds',
    'Vanilla',
];

/** Seasonings compare ignoring case and spacing at the ends. */
export const seasoningKey = (name: string) => name.trim().toLocaleLowerCase();

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();
const capitalised = (name: string) =>
    name[0].toLocaleUpperCase() + name.slice(1);

/**
 * "salt, pepper" adds Salt and Pepper: trimmed, capitalised, no repeats.
 */
export function withSeasonings(
    current: Seasoning[],
    typed: string,
): Seasoning[] {
    const next = [...current];
    for (const part of typed.split(/[,\n]/)) {
        const name = tidy(part);
        if (
            !name ||
            next.some((item) => seasoningKey(item.name) === seasoningKey(name))
        )
            continue;
        next.push({ name: capitalised(name) });
    }
    return next;
}

/** As saved: tidy names and amounts, emptied rows dropped. */
export function savedSeasonings(seasonings: Seasoning[]): Seasoning[] {
    return seasonings.flatMap(({ name, amount }) => {
        const tidyName = tidy(name);
        const tidyAmount = tidy(amount ?? '');
        return tidyName
            ? [
                  {
                      name: capitalised(tidyName),
                      ...(tidyAmount && { amount: tidyAmount }),
                  },
              ]
            : [];
    });
}

/** Rows as stored: names only (the first version) or name and amount. */
export function seasoningsOf(value: unknown): Seasoning[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item) =>
        typeof item === 'string'
            ? item.trim()
                ? [{ name: item.trim() }]
                : []
            : item && typeof item.name === 'string' && item.name.trim()
              ? [
                    {
                        name: item.name.trim(),
                        ...(typeof item.amount === 'string' &&
                            item.amount.trim() && {
                                amount: item.amount.trim(),
                            }),
                    },
                ]
              : [],
    );
}

export type SeasoningKind = 'shaker' | 'herb' | 'spice';

const SHAKER = /\b(salt|pepper|peppercorns?|seasoning|msg)\b/;
const HERB =
    /\b(basil|oregano|thyme|rosemary|parsley|dill|mint|sage|bay|chives?|tarragon|cilantro|marjoram|herbs?|leaf|leaves)\b/;

/** Which small picture a seasoning gets: a shaker, a leaf or a spice jar. */
export function seasoningKind(name: string): SeasoningKind {
    const key = seasoningKey(name);
    // "Salt and pepper" is a shaker; "Red pepper flakes" and "Cayenne
    // pepper" are spices.
    if (HERB.test(key)) return 'herb';
    if (SHAKER.test(key) && !/\b(flakes|powder|cayenne)\b/.test(key))
        return 'shaker';
    return 'spice';
}
