import { createPortal } from 'react-dom';
import { ActionSheetIcon } from '../components/ActionSheet';
import { FOOD_REMOVE_ZONE } from './useIngredientDrag';

/**
 * Where a finger drags a food to remove it, as Instagram's and Snapchat's
 * sticker bin: a round bin that rises in at the bottom of the screen while a
 * food is lifted by touch (`shown`), and grows and turns red with the food
 * over it (`active`; the food pales and shrinks, and the phone ticks), so
 * letting go is never a surprise. Let go there, the food goes in a puff
 * with an Undo. Always mounted, so it fades both in and out; only the drag
 * (`useIngredientDrag`, by `FOOD_REMOVE_ZONE`) reads where it is.
 */
export default function FoodRemoveZone({
    shown,
    active,
}: {
    shown: boolean;
    active: boolean;
}) {
    return createPortal(
        <div
            className="journal-food-remove-zone"
            {...{ [FOOD_REMOVE_ZONE]: '' }}
            data-shown={shown || undefined}
            data-active={(shown && active) || undefined}
            aria-hidden="true"
        >
            <span className="journal-food-remove-bin">
                <ActionSheetIcon symbol="trash" />
            </span>
        </div>,
        document.body,
    );
}
