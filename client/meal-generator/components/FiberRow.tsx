import type { ReactNode } from 'react';
import { FIBER_DAILY_VALUE_GRAMS } from '../../../shared/micronutrients';
import { dailyValueText } from '../../utils/nutrition';
import NutrientIcon from './NutrientIcon';

/**
 * Fibre as a row of the vitamins and minerals list (it is none of them,
 * so it comes before their rows or heading): its grams and a bar of the
 * Daily Value. `trackWrapper` lets Key Nutrients make the bar open the
 * ingredients behind it.
 */
export default function FiberRow({
    grams,
    label = 'Fiber',
    basis,
    missing = false,
    colored = false,
    trackWrapper,
}: {
    /** Undefined when no ingredient's fibre is known. */
    grams: number | undefined;
    label?: string;
    /** For the bar's label: "per 100 grams", "in this meal"… */
    basis: string;
    /** Some ingredients have no fibre value. */
    missing?: boolean;
    colored?: boolean;
    trackWrapper?: (track: ReactNode, percentageText: string) => ReactNode;
}) {
    const percentage =
        grams === undefined ? 0 : (grams / FIBER_DAILY_VALUE_GRAMS) * 100;
    const percentageText = dailyValueText(percentage);
    const track = grams !== undefined && (
        <>
            <progress
                max={100}
                value={Math.min(100, percentage)}
                aria-label={`${label} daily value ${basis}`}
                aria-valuetext={`${percentageText} of Daily Value${missing ? ' from ingredients with available data' : ''}`}
            />
            <span aria-hidden="true">{percentageText} DV</span>
        </>
    );
    return (
        <li data-nutrient="fibre">
            <div className="ingredient-micronutrient-label">
                {colored && (
                    <NutrientIcon
                        id="fibre"
                        className="ingredient-micronutrient-icon"
                    />
                )}
                <span className="ingredient-micronutrient-trigger meal-fiber-label">
                    {label}
                </span>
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
