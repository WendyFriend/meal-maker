/**
 * The tip jar's amounts (Support Meal Maker), each a Stripe Payment Link
 * for the Meal Maker App Fund that collects an email, so backers hear first
 * when the iPhone and Android apps are out. Named as backer levels,
 * from a friend to a founding backer, since the money builds the app.
 */
export const SUPPORT_LINKS: {
    amount: number;
    label: string;
    emoji: string;
    url: string;
}[] = [
    {
        amount: 2,
        label: 'Friend',
        emoji: '👋',
        url: 'https://buy.stripe.com/14AcN76142oP55g5x9b7y00',
    },
    {
        amount: 5,
        label: 'Supporter',
        emoji: '💛',
        url: 'https://buy.stripe.com/9B68wR7583sTgNYbVxb7y01',
    },
    {
        amount: 7,
        label: 'Backer',
        emoji: '⭐️',
        url: 'https://buy.stripe.com/3cI9AV4X01kLfJU8Jlb7y02',
    },
    {
        amount: 10,
        label: 'Champion',
        emoji: '🏅',
        url: 'https://buy.stripe.com/14A00lgFId3tbtEe3Fb7y03',
    },
    {
        amount: 20,
        label: 'Founding backer',
        emoji: '🏆',
        url: 'https://buy.stripe.com/5kQ7sN4X0aVlbtEe3Fb7y04',
    },
];
