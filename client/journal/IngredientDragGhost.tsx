import type { Ref } from 'react';
import { createPortal } from 'react-dom';
import type { MealIngredient } from '../../shared/types/types';
import IngredientThumbnail from '../meal-generator/components/IngredientThumbnail';
import { amountUnit, formatAmount } from '../utils/servings';
import { ingredientPicture } from '../utils/foodPicture';

/**
 * The food being dragged to another meal: a small lifted card with its
 * picture, name and amount that follows the pointer (placed by
 * `useIngredientDrag`), with a ＋ badge while Alt copies it.
 */
export default function IngredientDragGhost({
    ghostRef,
    ingredient,
    copying,
}: {
    ghostRef: Ref<HTMLDivElement>;
    ingredient: MealIngredient;
    copying: boolean;
}) {
    return createPortal(
        <div
            ref={ghostRef}
            className="journal-ingredient-ghost"
            aria-hidden="true"
        >
            <div className="journal-ingredient-ghost-card">
                <IngredientThumbnail {...ingredientPicture(ingredient)} />
                <span className="journal-ingredient-ghost-name">
                    {ingredient.name}
                </span>
                <span className="journal-ingredient-ghost-amount">
                    {formatAmount(ingredient)} {amountUnit(ingredient)}
                </span>
                {copying && (
                    <span className="journal-ingredient-ghost-copy">+</span>
                )}
            </div>
        </div>,
        document.body,
    );
}
