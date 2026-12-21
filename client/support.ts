/**
 * The tip jar's amounts (Support Meal Maker), each a Stripe Payment Link
 * (one-off, in US dollars). One is marked as suggested, as donation forms
 * do to show what's typical: it anchors the choice without pressing anyone.
 */
export const SUPPORT_LINKS: {
    amount: number;
    url: string;
    suggested?: boolean;
}[] = [
    { amount: 2, url: 'https://buy.stripe.com/14AcN76142oP55g5x9b7y00' },
    {
        amount: 5,
        url: 'https://buy.stripe.com/9B68wR7583sTgNYbVxb7y01',
        suggested: true,
    },
    { amount: 7, url: 'https://buy.stripe.com/3cI9AV4X01kLfJU8Jlb7y02' },
    { amount: 10, url: 'https://buy.stripe.com/14A00lgFId3tbtEe3Fb7y03' },
    { amount: 20, url: 'https://buy.stripe.com/5kQ7sN4X0aVlbtEe3Fb7y04' },
];
