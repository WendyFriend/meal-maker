import { useId, useState, type ReactNode } from 'react';
import {
    MICRONUTRIENTS,
    type MicronutrientValues,
    type MicronutrientKey,
} from '../../../shared/micronutrients';
import { MICRONUTRIENT_INFORMATION } from './micronutrientInformation';
import MicronutrientContributors, {
    type MicronutrientContributions,
} from './MicronutrientContributors';
import NutrientIcon from './NutrientIcon';
import { dailyValueText } from '../../utils/nutrition';
import { useDailyTargets } from '../../hooks/useDailyTargets';
import { useShowsNutrient } from '../../settings';
import './IngredientNutritionDetails.css';

export type MicronutrientEditor = {
    values: Partial<Record<MicronutrientKey, string>>;
    onChange: (key: MicronutrientKey, value: string) => void;
    disabled?: boolean;
    /** Skip the "Enter amounts per 100 g" note, e.g. in the sheet. */
    hideHint?: boolean;
};

function isAmount(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export default function MicronutrientList({
    amounts,
    basis = 'per 100 grams',
    contributions,
    editor,
    contributionScope,
    leadingItem,
    onOpen,
}: {
    amounts: MicronutrientValues;
    contributionScope?: string;
    editor?: MicronutrientEditor;
    basis?: string;
    contributions?: MicronutrientContributions;
    leadingItem?: ReactNode;
    /** Its name opens more about it (My Diary: foods rich in it)
     *  instead of the explanation below it. */
    onOpen?: (key: MicronutrientKey) => void;
}) {
    const [expandedNutrient, setExpandedNutrient] = useState<
        (typeof MICRONUTRIENTS)[number]['key'] | null
    >(null);
    const detailsId = useId();
    const { targets } = useDailyTargets();
    const shows = useShowsNutrient();
    return (
        <ul className="ingredient-micronutrients">
            {leadingItem}
            {MICRONUTRIENTS.filter(({ key }) => shows(key)).map(
                ({ key, label, unit }) => {
                    const dailyValue = targets[key];
                    const inputValue =
                        editor?.values[key] ?? String(amounts[key] ?? '');
                    const amount = editor
                        ? inputValue.trim() === ''
                            ? undefined
                            : Number(inputValue)
                        : amounts[key];
                    const available = isAmount(amount);
                    const percentage = available
                        ? (amount / dailyValue) * 100
                        : 0;
                    const percentageText = dailyValueText(percentage);
                    const expanded = expandedNutrient === key;
                    const information = MICRONUTRIENT_INFORMATION[key];
                    const informationId = `${detailsId}-${key}`;
                    const contribution = contributions?.[key];
                    const hasMissingData = Boolean(
                        contribution?.missing.length,
                    );
                    const trackContent = (
                        <>
                            <progress
                                max={100}
                                value={Math.min(100, percentage)}
                                aria-label={`${label} daily target ${basis}`}
                                aria-valuetext={`${percentageText} of your daily target${hasMissingData ? ' from ingredients with available data' : ''}`}
                            />
                            <span aria-hidden="true">{percentageText}</span>
                        </>
                    );
                    return (
                        <li key={key} data-nutrient={key}>
                            <div className="ingredient-micronutrient-label">
                                <NutrientIcon
                                    id={key}
                                    className="ingredient-micronutrient-icon"
                                />
                                <button
                                    type="button"
                                    className="ingredient-micronutrient-trigger"
                                    {...(onOpen
                                        ? {
                                              'aria-haspopup':
                                                  'dialog' as const,
                                              onClick: () => onOpen(key),
                                          }
                                        : {
                                              'aria-expanded': expanded,
                                              'aria-controls': informationId,
                                              onClick: () =>
                                                  setExpandedNutrient(
                                                      expanded ? null : key,
                                                  ),
                                          })}
                                >
                                    {label}
                                    <svg viewBox="0 0 16 16" aria-hidden="true">
                                        {/* › opens the sheet, ▾ the explanation */}
                                        <path
                                            d={
                                                onOpen
                                                    ? 'm6 4 4 4-4 4'
                                                    : 'm5 6 3 3 3-3'
                                            }
                                        />
                                    </svg>
                                </button>
                                {editor ? (
                                    <label className="ingredient-inline-value">
                                        <input
                                            type="number"
                                            min="0"
                                            step="any"
                                            aria-label={`${label} per 100 g (${unit})`}
                                            value={inputValue}
                                            disabled={editor.disabled}
                                            onChange={(event) =>
                                                editor.onChange(
                                                    key,
                                                    event.target.value,
                                                )
                                            }
                                        />
                                        <span className="nutrition-facts-unit">
                                            {unit}
                                        </span>
                                    </label>
                                ) : (
                                    <span className="ingredient-micronutrient-value">
                                        <span>
                                            {available
                                                ? `${Number(amount.toFixed(2))} ${unit}`
                                                : 'N/A'}
                                        </span>
                                        {!available && hasMissingData && (
                                            <small>Missing</small>
                                        )}
                                    </span>
                                )}
                            </div>
                            {contribution
                                ? (available || hasMissingData) && (
                                      <MicronutrientContributors
                                          label={label}
                                          scopeLabel={contributionScope}
                                          unit={unit}
                                          dailyValue={dailyValue}
                                          contribution={contribution}
                                          percentageText={
                                              available ? percentageText : 'N/A'
                                          }
                                          trigger={
                                              available ? (
                                                  trackContent
                                              ) : (
                                                  <span className="micronutrient-missing-trigger">
                                                      See missing ingredients
                                                  </span>
                                              )
                                          }
                                      />
                                  )
                                : available && (
                                      <div className="ingredient-micronutrient-track">
                                          {trackContent}
                                      </div>
                                  )}
                            <div
                                id={informationId}
                                hidden={!expanded}
                                className="ingredient-micronutrient-explanation"
                            >
                                <p>{information.description}</p>
                                <a
                                    href={information.source}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    NIH: about {label} ↗
                                </a>
                            </div>
                        </li>
                    );
                },
            )}
        </ul>
    );
}
