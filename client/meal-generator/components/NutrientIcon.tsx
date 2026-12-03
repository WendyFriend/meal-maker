import type { ReactNode } from 'react';
import type { MicronutrientKey } from '../../../shared/micronutrients';
import './nutrientColors.css';

export type NutrientId = 'protein' | 'fibre' | 'carbs' | MicronutrientKey;

const shield = (
    <path d="M12 3c2 1.6 4.6 2.5 7 2.5V12c0 4.4-3 7.4-7 9-4-1.6-7-4.6-7-9V5.5c2.4 0 5-.9 7-2.5Z" />
);

const icons: Record<NutrientId, ReactNode> = {
    protein: <path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" />,
    fibre: (
        <path d="M5 19c0-8.3 5.7-14 14-14 0 8.3-5.7 14-14 14Zm0 0 7.5-7.5" />
    ),
    carbs: (
        <path d="M12 21V9m0 0c-2.2-1-3.3-3-3.3-5.5C11 4.4 12 6.4 12 9Zm0 0c2.2-1 3.3-3 3.3-5.5C13 4.4 12 6.4 12 9Zm0 6c-2.4-.8-4-2.6-4-5 2.4.7 4 2.6 4 5Zm0 0c2.4-.8 4-2.6 4-5-2.4.7-4 2.6-4 5Z" />
    ),
    // Vitamins and minerals, by what they do for you.
    ironPer100g: (
        <path d="M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5Z" />
    ),
    calciumPer100g: (
        <path d="M17 10c.7-.7 1.69 0 2.5 0a2.5 2.5 0 1 0 0-5 .5.5 0 0 1-.5-.5 2.5 2.5 0 1 0-5 0c0 .81.7 1.8 0 2.5l-7 7c-.7.7-1.69 0-2.5 0a2.5 2.5 0 0 0 0 5c.28 0 .5.22.5.5a2.5 2.5 0 1 0 5 0c0-.81-.7-1.8 0-2.5Z" />
    ),
    magnesiumPer100g: <path d="M3 12h4l3-7 4 14 3-7h4" />,
    zincPer100g: shield,
    seleniumPer100g: shield,
    folatePer100g: (
        <path d="M12 20v-8m0 0c0-3.3-2.2-5.5-6.5-5.5 0 3.3 2.2 5.5 6.5 5.5Zm0 0c0-3.3 2.2-5.5 6.5-5.5 0 3.3-2.2 5.5-6.5 5.5Z" />
    ),
    vitaminCPer100g: (
        <path d="M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 3.5v9m-3.9-6.75 7.8 4.5m-7.8 0 7.8-4.5" />
    ),
    vitaminB12Per100g: <path d="M13 3 5.5 13.5H12L11 21l7.5-10.5H12L13 3Z" />,
    cholinePer100g: (
        <path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Zm6 12 .8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8L18 15Z" />
    ),
};

/**
 * A nutrient's line icon, white on a filled circle in its own colour
 * (`data-nutrient` on an ancestor sets `--nutrient-color`, see
 * nutrientColors.css): the meal highlights and, on wide screens, Key
 * Nutrients share them, so a nutrient looks the same everywhere.
 */
export default function NutrientIcon({
    id,
    className,
}: {
    id: NutrientId;
    className?: string;
}) {
    return (
        <svg
            className={`nutrient-icon${className ? ` ${className}` : ''}`}
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
        >
            {icons[id]}
        </svg>
    );
}
