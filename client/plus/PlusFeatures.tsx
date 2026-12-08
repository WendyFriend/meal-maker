/** The sparkle that marks Plus, drawn inside a 24-unit svg. */
export function PlusIconPaths() {
    return (
        <>
            <path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.5l-1.9-5.7-5.6-1.9L10.1 9Z" />
            <path d="M18.5 3.5v3M17 5h3" />
        </>
    );
}

/** The sparkle as an icon (the Plus page, prompts and toast). */
export function PlusIcon() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <PlusIconPaths />
        </svg>
    );
}

/** A plan's ✓ (the Plus page's checklist and the Pricing page's cards). */
export function Tick() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
    );
}

/** What Plus adds, as short labels (as Spotify's and ElevenLabs' plans list them). */
const PLUS_FEATURES = [
    'Unlimited meal ideas for your goals',
    'Unlimited food and label scans',
    'Unlimited photos for your recipes and foods',
    'Weekly Report of your calorie and macro trends',
];

/**
 * What Plus adds as a checklist, a coral ✓ before each label: on the Plus
 * page and its welcome, or restyled by `className` (the Pricing page).
 */
export function PlusFeatureList({
    className = 'plus-features',
}: {
    className?: string;
}) {
    return (
        <ul className={className}>
            {PLUS_FEATURES.map((feature) => (
                <li key={feature}>
                    <Tick />
                    {feature}
                </li>
            ))}
        </ul>
    );
}
