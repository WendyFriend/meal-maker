import { useCallback, useRef, useState, type SyntheticEvent } from 'react';
import type { GenerateMealResponse } from '../../shared/types/types';
import {
    deleteJournalEntry,
    saveJournalEntry,
} from '../services/journalService';
import MyDayIcon from '../components/MyDayIcon';
import ActionToast from '../components/ActionToast';
import { successToastColors } from '../components/actionToastColors';
import { useAccountGate } from '../auth/AccountGate';
import { servingPortion } from '../utils/servings';
import { PortionSheet } from './PortionPicker';
import './LogMealButton.css';

const stop = (event: SyntheticEvent) => event.stopPropagation();

export type JournalControl = {
    entryId: string | null;
    onChange: (id: string | null) => void;
};
export default function LogMealButton({
    meal,
    control,
    disabled = false,
    onAuthRequired,
    destinationLabel = 'My Day',
    feedbackDurationMs,
    servings = 1,
}: {
    meal: GenerateMealResponse;
    control?: JournalControl;
    disabled?: boolean;
    onAuthRequired?: () => boolean;
    destinationLabel?: string;
    feedbackDurationMs?: number;
    /** A batch recipe's servings: adding first asks how many were eaten. */
    servings?: number;
}) {
    const accountGate = useAccountGate();
    const [choosingPortion, setChoosingPortion] = useState(false);
    const [localEntryId, setLocalEntryId] = useState<string | null>(null);
    const entryId = control ? control.entryId : localEntryId;
    const [saving, setSaving] = useState(false);
    // Shown at once while the request runs, so the tap feels immediate.
    const [optimisticAdded, setOptimisticAdded] = useState<boolean | null>(
        null,
    );
    const added = optimisticAdded ?? Boolean(entryId);
    const [feedback, setFeedback] = useState<string>();
    const [error, setError] = useState<string>();
    const pending = useRef(false);
    const closeFeedback = useCallback(() => setFeedback(undefined), []);
    async function toggleMeal(eaten?: number) {
        if (disabled || pending.current) return;
        if (onAuthRequired?.()) return;
        if (!entryId && servings > 1 && eaten === undefined) {
            setError(undefined);
            setChoosingPortion(true);
            return;
        }
        const portion = {
            eatenAt: new Date().toISOString(),
            mealName: meal.mealName,
            ingredients: servingPortion(
                meal.ingredients,
                eaten ?? servings,
                servings,
            ),
        };
        // A guest (shared recipe) is asked to create an account; the
        // portion is added once they have.
        if (!entryId && accountGate?.({ kind: 'meals', meals: [portion] })) {
            setChoosingPortion(false);
            return;
        }
        pending.current = true;
        setSaving(true);
        setError(undefined);
        setOptimisticAdded(!entryId);
        setFeedback(entryId ? undefined : `Added to ${destinationLabel}.`);
        const setEntryId = control?.onChange ?? setLocalEntryId;
        try {
            if (entryId) {
                await deleteJournalEntry(entryId);
                setEntryId(null);
            } else {
                const entry = await saveJournalEntry(portion);
                setEntryId(entry.id);
                setChoosingPortion(false);
            }
        } catch {
            setFeedback(undefined);
            setError(
                entryId
                    ? `Could not remove this meal from ${destinationLabel}. Please try again.`
                    : `Could not add this meal to ${destinationLabel}. Please try again.`,
            );
        } finally {
            pending.current = false;
            setOptimisticAdded(null);
            setSaving(false);
        }
    }
    const label = added
        ? `Remove from ${destinationLabel}`
        : `Add to ${destinationLabel}`;
    return (
        <div className="journal-log-action">
            <button
                type="button"
                className="journal-log-trigger"
                aria-label={label}
                title={label}
                aria-pressed={added}
                aria-busy={saving}
                // Stays enabled while saving (taps are ignored until it
                // settles) so the instant feedback is not dimmed.
                disabled={
                    disabled ||
                    (!added &&
                        !meal.ingredients.some(
                            (ingredient) => ingredient.weight > 0,
                        ))
                }
                onClick={() => void toggleMeal()}
            >
                <MyDayIcon remove={added} />
            </button>
            {choosingPortion && (
                // The sheet is portaled, but React still bubbles its events
                // to the row around this button (swipe, press, menu).
                <span
                    className="journal-log-portion"
                    onPointerDown={stop}
                    onPointerMove={stop}
                    onPointerUp={stop}
                    onPointerCancel={stop}
                    onClick={stop}
                    onContextMenu={stop}
                    onKeyDown={stop}
                >
                    <PortionSheet
                        recipeName={meal.mealName}
                        ingredients={meal.ingredients}
                        servings={servings}
                        busy={saving}
                        error={error}
                        onAdd={(eaten) => void toggleMeal(eaten)}
                        onClose={() => setChoosingPortion(false)}
                    />
                </span>
            )}
            {feedback && (
                <ActionToast
                    key={feedback}
                    message={feedback}
                    placement="floating"
                    colors={successToastColors}
                    onClose={closeFeedback}
                    durationMs={feedbackDurationMs ?? 1800}
                />
            )}
            {error && !choosingPortion && (
                <p className="journal-log-error" role="alert">
                    {error}
                </p>
            )}
        </div>
    );
}
