import { useState, type ReactNode } from 'react';
import type { IngredientInfo, MealIngredient } from '../../shared/types/types';
import IngredientCalorieContribution from '../meal-generator/components/IngredientCalorieContribution';
import IngredientNutritionSheet from '../meal-generator/components/IngredientNutritionSheet';
import NutritionInfo from '../meal-generator/components/NutritionInfo';
import IngredientThumbnail from '../meal-generator/components/IngredientThumbnail';
import { IngredientWeightInput } from '../meal-generator/components/IngredientWeightInput';
import LoadingSpinner from './LoadingSpinner';
import { hasNoMatch } from '../services/nutritionLookupError';
import {
    amountOf,
    amountStep,
    amountUnit,
    formatAmount,
} from '../utils/servings';
import { ingredientPicture } from '../utils/foodPicture';
import './IngredientSectionRow.css';

type WeightControls = {
    value: string;
    onChange: (value: string) => void;
    onBlur: () => void;
    onEnter?: () => void;
    onFocus?: (input: HTMLInputElement) => void;
    onDecrease: () => void;
    onIncrease: () => void;
    /** Switches grams ↔ pieces with a tap on the unit (a countable food). */
    onToggleUnit?: () => void;
};

/** Shared ingredient row used by recipe details and planned meals. */
export default function IngredientSectionRow({
    ingredient,
    calorieScale,
    weightControls,
    showNutritionSheet = true,
    showChevron = false,
    nutritionLookingUp = false,
    onNutritionResolved,
    onNameClick,
    nameEditor,
    onWeightClick,
    onSaveNutrition,
    onRenameNutrition,
    onStarAuthRequired,
    className = '',
}: {
    ingredient: MealIngredient;
    calorieScale: number;
    weightControls?: WeightControls;
    showNutritionSheet?: boolean;
    /** `'space'` keeps the chevron's width without showing it, so names
     *  wrap the same in view and edit mode. */
    showChevron?: boolean | 'space';
    nutritionLookingUp?: boolean;
    onNutritionResolved?: (ingredient: IngredientInfo) => void;
    /**
     * Replaces opening the nutrition sheet, e.g. to rename while editing;
     * the picture still opens it.
     */
    onNameClick?: () => void;
    /** Shown in the name's place (a rename field). */
    nameEditor?: ReactNode;
    /** Makes a read-only weight a button, e.g. to start editing it. */
    onWeightClick?: () => void;
    /** Lets the nutrition sheet fix a wrong match or wrong numbers. */
    onSaveNutrition?: (
        ingredient: IngredientInfo,
        saveToUserIngredients: boolean,
    ) => Promise<void>;
    /** Renames from the sheet's title, optionally saving to My Foods. */
    onRenameNutrition?: (
        ingredient: IngredientInfo,
        saveToUserIngredients: boolean,
    ) => Promise<void>;
    /** Guests: the sheet's ☆ asks for an account instead of saving. */
    onStarAuthRequired?: () => boolean;
    className?: string;
}) {
    const [nutritionOpen, setNutritionOpen] = useState(false);
    const displayName = ingredient.name;
    const chevronClass =
        showChevron === 'space'
            ? 'ingredient-name-chevron ingredient-name-chevron-space'
            : 'ingredient-name-chevron';
    const thumbnail = (
        <IngredientThumbnail {...ingredientPicture(ingredient)} />
    );
    // Grams, servings for a recipe food ("1½ srv") or pieces ("2 pc").
    const unit = amountUnit(ingredient);
    const counted = unit !== 'g';
    const amount = formatAmount(ingredient);
    // The unit is its own span, so a page can line it up with the edit
    // field's unit column.
    const amountText = (
        <>
            {amount}
            <span className="ingredient-weight-unit"> {unit}</span>
        </>
    );
    const unitWords = {
        g: ['gram', 'grams'],
        srv: ['serving', 'servings'],
        pc: ['piece', 'pieces'],
    }[unit];
    // What the unit pill switches to.
    const switchTo =
        unit !== 'g'
            ? 'grams'
            : ingredient.servingWeight !== undefined
              ? 'servings'
              : 'pieces';
    const amountLabel = `${counted ? 'amount' : 'weight'}, ${amount} ${amountOf(ingredient) === 1 ? unitWords[0] : unitWords[1]}`;
    const step = amountStep(ingredient);
    const stepLabel =
        step === 0.5
            ? `half a ${unitWords[0]}`
            : `${step} ${step === 1 ? unitWords[0] : unitWords[1]}`;
    const calories = ingredient.nutritionUnavailable
        ? undefined
        : (ingredient.caloriesPer100g * ingredient.weight) / 100;

    return (
        <>
            <div
                className={`meal-ingredient ingredient-section-row${weightControls ? '' : ' ingredient-section-row--readonly'} ${className}`.trim()}
            >
                {showNutritionSheet ? (
                    // The picture opens the sheet too. While the name renames
                    // (editing) it is the way in, so it is a real button;
                    // otherwise the name already serves keyboards and screen
                    // readers, so this is a pointer shortcut.
                    <button
                        type="button"
                        className="ingredient-thumbnail-button"
                        {...(onNameClick
                            ? {
                                  'aria-label': `Open ${displayName} nutrition`,
                                  title: 'Nutrition',
                              }
                            : { tabIndex: -1, 'aria-hidden': true })}
                        onClick={() => setNutritionOpen(true)}
                    >
                        {thumbnail}
                    </button>
                ) : (
                    thumbnail
                )}
                <div className="ingredient-info">
                    {nameEditor ? (
                        <div className="ingredient-info-heading">
                            {nameEditor}
                        </div>
                    ) : (
                        <div className="ingredient-info-heading">
                            {showNutritionSheet ? (
                                <button
                                    type="button"
                                    className="ingredient-name ingredient-name-button"
                                    aria-label={
                                        onNameClick
                                            ? `Rename ${displayName}`
                                            : undefined
                                    }
                                    onClick={
                                        onNameClick ??
                                        (() => setNutritionOpen(true))
                                    }
                                >
                                    {displayName}
                                    {showChevron &&
                                        !ingredient.nutritionUnavailable && (
                                            <span
                                                className={chevronClass}
                                                aria-hidden="true"
                                            />
                                        )}
                                </button>
                            ) : (
                                <span className="ingredient-name">
                                    {displayName}
                                </span>
                            )}
                            {ingredient.nutritionUnavailable &&
                                !nutritionLookingUp && (
                                    <NutritionInfo
                                        label={`Nutrition unavailable for ${displayName}`}
                                        triggerClassName="nutrition-info-button ingredient-nutrition-warning"
                                        trigger={
                                            <svg
                                                viewBox="0 0 24 24"
                                                aria-hidden="true"
                                            >
                                                <path d="M12 5.5v9" />
                                                <circle
                                                    cx="12"
                                                    cy="18"
                                                    r=".8"
                                                />
                                            </svg>
                                        }
                                    >
                                        <p className="ingredient-nutrition-warning-message">
                                            {hasNoMatch(displayName)
                                                ? 'No matching food found.'
                                                : 'Nutrition unavailable right now.'}
                                        </p>
                                        {showNutritionSheet &&
                                            !hasNoMatch(displayName) && (
                                                // The sheet looks it up again.
                                                <button
                                                    type="button"
                                                    className="nutrition-retry-button"
                                                    onClick={() =>
                                                        setNutritionOpen(true)
                                                    }
                                                >
                                                    Try again
                                                </button>
                                            )}
                                    </NutritionInfo>
                                )}
                            {ingredient.nutritionUnavailable &&
                                nutritionLookingUp && (
                                    <span
                                        className="ingredient-nutrition-loading"
                                        role="status"
                                        aria-label={`Finding nutrition for ${displayName}`}
                                    >
                                        <LoadingSpinner size="small" />
                                    </span>
                                )}
                            {showNutritionSheet &&
                                showChevron &&
                                ingredient.nutritionUnavailable &&
                                (showChevron === 'space' ? (
                                    <span
                                        className="ingredient-chevron-button"
                                        aria-hidden="true"
                                    >
                                        <span className={chevronClass} />
                                    </span>
                                ) : (
                                    <button
                                        type="button"
                                        className="ingredient-chevron-button"
                                        aria-label={`Open ${displayName} nutrition`}
                                        onClick={() => setNutritionOpen(true)}
                                    >
                                        <span
                                            className={chevronClass}
                                            aria-hidden="true"
                                        />
                                    </button>
                                ))}
                        </div>
                    )}
                    <IngredientCalorieContribution
                        name={displayName}
                        calories={calories}
                        scale={calorieScale}
                    />
                </div>
                <div className="ingredient-portion-summary">
                    {weightControls ? (
                        <div
                            className={`ingredient-weight-control${counted ? ' ingredient-weight-control--servings' : ''}`}
                        >
                            <button
                                type="button"
                                aria-label={`Decrease ${ingredient.name} by ${stepLabel}`}
                                onClick={weightControls.onDecrease}
                            >
                                −
                            </button>
                            <IngredientWeightInput
                                value={weightControls.value}
                                name={ingredient.name}
                                onChange={weightControls.onChange}
                                onBlur={weightControls.onBlur}
                                onEnter={weightControls.onEnter}
                                onFocus={weightControls.onFocus}
                                unit={unit}
                            />
                            {weightControls.onToggleUnit ? (
                                <button
                                    type="button"
                                    className="ingredient-weight-unit ingredient-unit-toggle"
                                    aria-label={`${ingredient.name} in ${unitWords[1]}; switch to ${switchTo}`}
                                    title={
                                        unit !== 'g'
                                            ? 'Weigh in grams'
                                            : ingredient.servingWeight !==
                                                undefined
                                              ? 'Count in servings'
                                              : 'Count in pieces'
                                    }
                                    onClick={weightControls.onToggleUnit}
                                >
                                    {unit}
                                </button>
                            ) : (
                                <span className="ingredient-weight-unit">
                                    {unit}
                                </span>
                            )}
                            <button
                                type="button"
                                aria-label={`Increase ${ingredient.name} by ${stepLabel}`}
                                onClick={weightControls.onIncrease}
                            >
                                +
                            </button>
                        </div>
                    ) : (
                        <div
                            className={`ingredient-weight-control ingredient-weight-control--readonly${counted ? ' ingredient-weight-control--servings' : ''}`}
                        >
                            {onWeightClick ? (
                                <button
                                    type="button"
                                    className="ingredient-weight-readonly ingredient-weight-edit"
                                    aria-label={`Edit ${ingredient.name} ${amountLabel}`}
                                    onClick={onWeightClick}
                                >
                                    {amountText}
                                </button>
                            ) : (
                                <span className="ingredient-weight-readonly">
                                    {amountText}
                                </span>
                            )}
                        </div>
                    )}
                    <span className="ingredient-calorie-value">
                        {calories === undefined
                            ? '—'
                            : `${Math.round(calories)} kcal`}
                    </span>
                </div>
            </div>
            {nutritionOpen && (
                <IngredientNutritionSheet
                    ingredient={ingredient}
                    onClose={() => setNutritionOpen(false)}
                    onNutritionResolved={onNutritionResolved}
                    onSave={onSaveNutrition}
                    onRename={onRenameNutrition}
                    onStarAuthRequired={onStarAuthRequired}
                />
            )}
        </>
    );
}
