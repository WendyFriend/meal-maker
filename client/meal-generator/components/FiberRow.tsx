import type { ReactNode } from 'react';
import { dailyValueText } from '../../utils/nutrition';
import { useDailyTargets } from '../../hooks/useDailyTargets';
import { useShowsNutrient } from '../../settings';
import NutrientIcon from './NutrientIcon';

/**
 * Fibre as a row of the vitamins and minerals list (it is none of them,
 * so it comes before their rows or heading): its grams and a bar of the
 * Daily Value. `trackWrapper` lets Key Nutrients make the bar open the
 * ingredients behind it. The target is the person's (`useDailyTargets`).
 */
export default function FiberRow({
    grams,
    label = 'Fiber',
    basis,
    missing = false,
    trackWrapper,
    onOpen,
}: {
    /** Undefined when no ingredient's fibre is known. */
    grams: number | undefined;
    label?: string;
    /** For the bar's label: "per 100 grams", "in this meal"… */
    basis: string;
    /** Some ingredients have no fibre value. */
    missing?: boolean;
    trackWrapper?: (track: ReactNode, percentageText: string) => ReactNode;
    /** Its name opens more about it (My Diary: foods rich in it). */
    onOpen?: () => void;
}) {
    const { targets } = useDailyTargets();
    const shows = useShowsNutrient();
    const percentage = grams === undefined ? 0 : (grams / targets.fibre) * 100;
    const percentageText = dailyValueText(percentage);
    const track = grams !== undefined && (
        <>
            <progress
                max={100}
                value={Math.min(100, percentage)}
                aria-label={`${label} daily target ${basis}`}
                aria-valuetext={`${percentageText} of your daily target${missing ? ' from ingredients with available data' : ''}`}
            />
            <span aria-hidden="true">{percentageText}</span>
        </>
    );
    if (!shows('fibre')) return null;
    return (
        <li data-nutrient="fibre">
            <div className="ingredient-micronutrient-label">
                <NutrientIcon
                    id="fibre"
                    className="ingredient-micronutrient-icon"
                />
                {onOpen ? (
                    <button
                        type="button"
                        className="ingredient-micronutrient-trigger"
                        aria-haspopup="dialog"
                        onClick={onOpen}
                    >
                        {label}
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path d="m6 4 4 4-4 4" />
                        </svg>
                    </button>
                ) : (
                    <span className="ingredient-micronutrient-trigger meal-fiber-label">
                        {label}
                    </span>
                )}
                <span className="ingredient-micronutrient-value">
                    <span>
                        {grams === undefined
                            ? 'N/A'
                            : `${Number(grams.toFixed(2))} g`}
                    </span>
                    {grams === undefined && missing && <small>Missing</small>}
                </span>
            </div>
            {trackWrapper
                ? trackWrapper(track, percentageText)
                : track && (
                      <div className="ingredient-micronutrient-track">
                          {track}
                      </div>
                  )}
        </li>
    );
}
