import { useState } from 'react';
import type { MealIngredient } from '../../shared/types/types';
import LoadingSpinner from '../components/LoadingSpinner';
import ServingsStepper from '../components/ServingsStepper';
import SlidingSheet from '../components/SlidingSheet';
import { ActionSheetHeading } from '../components/ActionSheet';
import { totalNutrition } from '../utils/nutrition';
import { MAX_SERVINGS, servingPortion } from '../utils/servings';
import './PortionPicker.css';

/**
 * How much of a batch recipe was eaten (e.g. 2 of 6 bread rolls; half a
 * serving at least), with what that portion adds. Like MyFitnessPal and Cronometer,
 * the recipe keeps its servings and the diary takes a count of them.
 */
export function PortionPicker({
    recipeName,
    ingredients,
    servings,
    busy = false,
    error,
    onAdd,
}: {
    recipeName: string;
    ingredients: MealIngredient[];
    servings: number;
    busy?: boolean;
    error?: string;
    onAdd: (eaten: number) => void;
}) {
    const [eaten, setEaten] = useState(1);
    const servingsWord = servings === 1 ? 'serving' : 'servings';
    const { calories } = totalNutrition(
        servingPortion(ingredients, eaten, servings),
    );
    return (
        <div className="portion-picker">
            <p className="portion-picker-recipe">{recipeName}</p>
            <p className="portion-picker-question" id="portion-picker-question">
                How many servings did you have?
            </p>
            <ServingsStepper
                label="Servings eaten"
                value={eaten}
                onChange={setEaten}
                min={0.5}
                max={MAX_SERVINGS}
                disabled={busy}
            />
            <p className="portion-picker-detail">
                of {servings} {servingsWord}
                {Number.isFinite(calories) && ` · ${Math.round(calories)} kcal`}
            </p>
            {error && (
                <p className="portion-picker-error" role="alert">
                    {error}
                </p>
            )}
            <button
                type="button"
                className="portion-picker-add"
                aria-busy={busy || undefined}
                disabled={busy}
                onClick={() => onAdd(eaten)}
            >
                {busy ? (
                    <LoadingSpinner size="small" tone="inherit" />
                ) : (
                    'Add to My Diary'
                )}
            </button>
        </div>
    );
}

/** The picker on its own sheet, for Add to My Diary on a recipe. */
export function PortionSheet({
    onClose,
    ...picker
}: Parameters<typeof PortionPicker>[0] & { onClose: () => void }) {
    return (
        <SlidingSheet
            className="action-sheet portion-sheet"
            labelledBy="portion-sheet-title"
            onClose={onClose}
            header={
                <ActionSheetHeading
                    id="portion-sheet-title"
                    title="Add to My Diary"
                    closeLabel="Close"
                    onClose={onClose}
                />
            }
        >
            <PortionPicker {...picker} />
        </SlidingSheet>
    );
}
