import type { Ref } from 'react';
import { createPortal } from 'react-dom';
import type { MealIngredient } from '../../shared/types/types';
import IngredientThumbnail from '../meal-generator/components/IngredientThumbnail';
import { amountUnit, formatAmount } from '../utils/servings';
import { ingredientPicture } from '../utils/foodPicture';

/**
 * The food being dragged to another meal: a small lifted card with its
 * picture, name and amount that follows the pointer (placed by
 * `useIngredientDrag`), with a ＋ badge while Alt copies it. Dragged away
 * from the meals (letting go there removes it) it pales, shrinks and
 * loses its colour, as an icon dragged off the macOS Dock, and goes in a
 * puff when let go (`poofGhost`).
 */
export default function IngredientDragGhost({
    ghostRef,
    ingredient,
    copying,
    removing = false,
    byTouch = false,
}: {
    ghostRef: Ref<HTMLDivElement>;
    ingredient: MealIngredient;
    copying: boolean;
    removing?: boolean;
    /** Lifted by a finger: over the bin it shrinks toward the fingertip. */
    byTouch?: boolean;
}) {
    return createPortal(
        <div
            ref={ghostRef}
            className="journal-ingredient-ghost"
            aria-hidden="true"
        >
            <div
                className="journal-ingredient-ghost-card"
                data-removing={removing || undefined}
                data-touch={byTouch || undefined}
            >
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
