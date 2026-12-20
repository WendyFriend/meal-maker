import type { MicronutrientKey } from '../../../shared/micronutrients';
import NutritionInfo from './NutritionInfo';
import type { ReactNode } from 'react';
import './MicronutrientContributors.css';

export type NutrientContribution = {
    ingredients: { name: string; amount: number }[];
    missing: string[];
};
export type MicronutrientContributions = Partial<
    Record<MicronutrientKey, NutrientContribution>
>;

/**
 * Above the bar, centred on its tip (where the amount reaches), as a
 * chart's tooltip sits over the value it explains.
 */
const AT_BAR_TIP = {
    above: true,
    x(trigger: HTMLElement) {
        const bar = trigger.querySelector('progress');
        const bounds = (bar ?? trigger).getBoundingClientRect();
        if (!bar) return bounds.left + bounds.width / 2;
        return bounds.left + bounds.width * (bar.value / (bar.max || 100));
    },
};

export default function MicronutrientContributors({
    label,
    unit,
    dailyValue,
    contribution,
    trigger,
    percentageText,
    scopeLabel = 'this meal',
    shareOf = 'your daily target',
}: {
    scopeLabel?: string;
    label: string;
    unit: string;
    /** Shown at the title's end; none for a nutrient without a target. */
    dailyValue?: number;
    /** What the percentage is of: "the fat" for a kind of fat. */
    shareOf?: string;
    contribution: NutrientContribution;
    trigger: ReactNode;
    percentageText: string;
}) {
    const top = contribution.ingredients.slice(0, 3);
    const dailyValueLabel =
        percentageText === 'N/A'
            ? percentageText
            : `${percentageText} of ${shareOf}`;
    return (
        <NutritionInfo
            label={`${label}: ${dailyValueLabel}. Show contributing and missing ingredients`}
            triggerClassName="ingredient-micronutrient-track micronutrient-contributors-track"
            trigger={trigger}
            openOnHover
            placement={AT_BAR_TIP}
        >
            <div className="micronutrient-contributors">
                {/* The target at the right, over the foods' amounts. */}
                <div className="micronutrient-contributors-title">
                    <h4>{label}</h4>
                    {dailyValue !== undefined && (
                        <p className="micronutrient-daily-target">
                            Daily target{' '}
                            <strong>
                                {dailyValue.toLocaleString()} {unit}
                            </strong>
                        </p>
                    )}
                </div>
                <p className="micronutrient-contributors-caption">
                    Top 3 contributors in {scopeLabel}
                </p>
                {top.length ? (
                    <ol>
                        {top.map(({ name, amount }) => (
                            <li key={name}>
                                <span>{name}</span>
                                <strong>
                                    {Number(amount.toPrecision(3))} {unit}
                                </strong>
                            </li>
                        ))}
                    </ol>
                ) : (
                    <p className="ingredient-details-note">
                        {contribution.missing.length
                            ? 'No contribution data is available yet.'
                            : 'No ingredient provides a measured amount of this nutrient.'}
                    </p>
                )}
                {contribution.missing.length > 0 && (
                    <div className="micronutrient-missing-data">
                        <h5>Missing data</h5>
                        <p>{contribution.missing.join(', ')}</p>
                        <span>
                            These ingredients are excluded from the total above.
                        </span>
                    </div>
                )}
            </div>
        </NutritionInfo>
    );
}
