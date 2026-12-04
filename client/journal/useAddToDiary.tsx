import { useRef, useState } from 'react';
import type { GenerateMealResponse } from '../../shared/types/types';
import type { JournalEntryInput } from '../../shared/types/journal';
import { saveJournalEntry } from '../services/journalService';
import ActionToast from '../components/ActionToast';
import { successToastColors } from '../components/actionToastColors';
import { useAccountGate } from '../auth/AccountGate';
import { servingPortion } from '../utils/servings';
import { PortionSheet } from './PortionPicker';

/** Whether a meal has anything to log (some food with a weight). */
export function canAddToDiary(meal: { ingredients: { weight: number }[] }) {
    return meal.ingredients.some((ingredient) => ingredient.weight > 0);
}

/** What the diary logs for `eaten` of a recipe's `servings`, now. */
export function diaryPortion(
    meal: GenerateMealResponse,
    eaten: number,
    servings: number,
): JournalEntryInput {
    return {
        eatenAt: new Date().toISOString(),
        mealName: meal.mealName,
        ingredients: servingPortion(meal.ingredients, eaten, servings),
    };
}

/**
 * Adds a recipe to the diary from a menu (My Recipes' right-click), as
 * `LogMealButton` does from its button: a batch first asks how many
 * servings were eaten, a guest is asked to make an account, and "Added to
 * My Diary." shows at once (replaced by an error if saving fails). Render
 * `ui` once; call `add` for any recipe.
 */
export function useAddToDiary(destinationLabel = 'My Diary') {
    const accountGate = useAccountGate();
    const [choosing, setChoosing] = useState<{
        meal: GenerateMealResponse;
        servings: number;
    } | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string>();
    const [toast, setToast] = useState<{
        key: number;
        message: string;
        failed?: boolean;
    } | null>(null);
    const toastKey = useRef(0);
    const pending = useRef(false);

    async function add(
        meal: GenerateMealResponse,
        servings = 1,
        eaten?: number,
    ) {
        if (pending.current) return;
        if (servings > 1 && eaten === undefined) {
            setError(undefined);
            setChoosing({ meal, servings });
            return;
        }
        const portion = diaryPortion(meal, eaten ?? servings, servings);
        if (accountGate?.({ kind: 'meals', meals: [portion] })) {
            setChoosing(null);
            return;
        }
        pending.current = true;
        setSaving(true);
        setError(undefined);
        setToast({
            key: ++toastKey.current,
            message: `Added to ${destinationLabel}.`,
        });
        try {
            await saveJournalEntry(portion);
            setChoosing(null);
        } catch {
            const message = `Could not add this meal to ${destinationLabel}. Please try again.`;
            if (eaten !== undefined && servings > 1) {
                // The servings sheet is still open: say it there.
                setToast(null);
                setError(message);
            } else {
                setToast({ key: ++toastKey.current, message, failed: true });
            }
        } finally {
            pending.current = false;
            setSaving(false);
        }
    }

    const ui = (
        <>
            {choosing && (
                <PortionSheet
                    recipeName={choosing.meal.mealName}
                    ingredients={choosing.meal.ingredients}
                    servings={choosing.servings}
                    busy={saving}
                    error={error}
                    onAdd={(eaten) =>
                        void add(choosing.meal, choosing.servings, eaten)
                    }
                    onClose={() => setChoosing(null)}
                />
            )}
            {toast && (
                <ActionToast
                    key={toast.key}
                    message={toast.message}
                    placement="floating"
                    colors={toast.failed ? undefined : successToastColors}
                    onClose={() => setToast(null)}
                />
            )}
        </>
    );

    return { add, ui };
}
