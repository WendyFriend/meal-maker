import type { ReactNode } from 'react';
import LoadingSpinner from '../../components/LoadingSpinner';
import type { IngredientInfo } from '../../../shared/types/types';
import {
    DAILY_VALUE_SOURCE,
    MICRONUTRIENTS,
    type MicronutrientValues,
} from '../../../shared/micronutrients';
import MicronutrientList, {
    type MicronutrientEditor,
} from './MicronutrientList';
import NutritionInfo from './NutritionInfo';
import FiberRow from './FiberRow';
import './IngredientNutritionDetails.css';
import type { useMicronutrientLookup } from '../../hooks/useMicronutrientLookup';
import { micronutrientLookupKey } from '../../services/micronutrientService';

export default function IngredientNutritionDetails({
    ingredient,
    micronutrientEditor,
    lookupState,
    footer,
    servingWeight,
    statusShown = false,
    colored = false,
}: {
    ingredient: IngredientInfo;
    lookupState: ReturnType<typeof useMicronutrientLookup>;
    micronutrientEditor?: MicronutrientEditor;
    footer?: ReactNode;
    /** Grams in one serving: shows one serving (amounts are typed per 100 g). */
    servingWeight?: number;
    /** Why the lookup failed is already shown above. */
    statusShown?: boolean;
    /** Each nutrient's icon, and its bar in its own colour (desktop). */
    colored?: boolean;
}) {
    const { data, loading, failed, unmatched, retry } = lookupState;
    const lookup = data[micronutrientLookupKey(ingredient.name)];
    const source = lookup?.nutritionSource ?? ingredient.nutritionSource;
    const perServing = servingWeight && !micronutrientEditor;
    const amounts: MicronutrientValues = {
        ...lookup,
        ...Object.fromEntries(
            Object.entries(ingredient).filter(
                ([, value]) => value !== undefined && value !== null,
            ),
        ),
        // Unavailable stays N/A even if a lookup has it.
        ...Object.fromEntries(
            (ingredient.unavailableMicronutrients ?? []).map((key) => [
                key,
                undefined,
            ]),
        ),
    };
    const shownAmounts = perServing
        ? Object.fromEntries(
              MICRONUTRIENTS.map(({ key }) => {
                  const amount = amounts[key];
                  return [
                      key,
                      typeof amount === 'number'
                          ? (amount * servingWeight) / 100
                          : undefined,
                  ];
              }),
          )
        : amounts;

    const fiberPer100g = ingredient.fiberPer100g;
    const fiber =
        typeof fiberPer100g === 'number' && Number.isFinite(fiberPer100g)
            ? perServing
                ? (fiberPer100g * servingWeight) / 100
                : fiberPer100g
            : undefined;
    const basisLabel = `${perServing ? 'Per serving' : 'Per 100 g'} · % DV`;

    return (
        <div className="ingredient-nutrition-details">
            {/* Fibre isn't a vitamin or mineral, so it stands on its own,
                a row like theirs just before their heading. Correcting the
                numbers edits it in the table above. */}
            {!micronutrientEditor && fiber !== undefined && (
                <section className="ingredient-fiber" aria-label="Fiber">
                    <ul
                        className={`ingredient-micronutrients${colored ? ' ingredient-micronutrients-colored' : ''}`}
                    >
                        <FiberRow
                            grams={fiber}
                            basis={perServing ? 'per serving' : 'per 100 grams'}
                            colored={colored}
                        />
                    </ul>
                </section>
            )}
            <section aria-label="Micronutrients" aria-busy={loading}>
                <div className="ingredient-details-heading">
                    <div className="ingredient-details-title">
                        <h3>Vitamins & minerals</h3>
                        <NutritionInfo>
                            {' '}
                            <p className="ingredient-details-note">
                                Percentages use{' '}
                                <a
                                    href={DAILY_VALUE_SOURCE}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    FDA Daily Values
                                </a>{' '}
                                for adults and children 4+. These are general
                                label references, not personalised targets. N/A
                                means data is unavailable.
                            </p>
                            {source && (
                                <p className="ingredient-details-note">
                                    Reference food:{' '}
                                    <a
                                        href={`https://fdc.nal.usda.gov/food-details/${source.fdcId}/nutrients`}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        {source.description} · USDA
                                    </a>
                                    . Values can vary by variety, brand and
                                    cooking method.
                                </p>
                            )}
                        </NutritionInfo>
                    </div>
                    <span>{basisLabel}</span>
                </div>
                {micronutrientEditor && !micronutrientEditor.hideHint && (
                    <p className="ingredient-details-note">
                        Enter amounts per 100 g. Leave blank to use reference
                        data when available.
                    </p>
                )}
                {loading && !micronutrientEditor ? (
                    <p
                        className="ingredient-details-note loading-label"
                        role="status"
                    >
                        <LoadingSpinner size="small" />
                        Loading micronutrients…
                    </p>
                ) : (
                    <>
                        {!statusShown && failed.length > 0 && (
                            <p
                                className="ingredient-details-note"
                                role="status"
                            >
                                Micronutrients are currently unavailable.{' '}
                                <button type="button" onClick={retry}>
                                    Try again
                                </button>
                            </p>
                        )}
                        {!statusShown && unmatched.length > 0 && (
                            <p
                                className="ingredient-details-note"
                                role="status"
                            >
                                No matching food found.
                            </p>
                        )}
                        <MicronutrientList
                            colored={colored}
                            editor={micronutrientEditor}
                            amounts={shownAmounts}
                            basis={perServing ? 'per serving' : 'per 100 grams'}
                        />
                    </>
                )}
                {footer}
            </section>
        </div>
    );
}
