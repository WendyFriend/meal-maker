/** A meal, a day, or a week's daily average (Weekly Report). */
export type Scope = 'meal' | 'day' | 'week';

/** How each scope is named: on the card, in the foods sheet and contributors. */
export const SCOPES = {
    meal: {
        region: 'Meal key nutrients',
        source: 'the ingredient amounts above',
        heading: 'This meal',
        basis: 'in this meal',
        contributors: 'this meal',
    },
    day: {
        region: 'Daily key nutrients',
        source: 'foods logged for this day',
        heading: 'This day',
        basis: 'for this day',
        contributors: 'this day',
    },
    week: {
        region: 'Weekly key nutrients',
        source: 'foods logged this week, averaged over the days logged',
        heading: 'Daily average',
        basis: 'per day on average',
        contributors: 'an average day',
    },
} satisfies Record<Scope, Record<string, string>>;
