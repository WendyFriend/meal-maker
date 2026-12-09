import { useEffect, useId, useRef, useState } from 'react';
import SlidingSheet from '../../components/SlidingSheet';
import type { MealPreference } from '../../../shared/types/types';
import MealGoalWheel from './MealGoalWheel';
import { ConfirmButton } from '../../components/ConfirmCancelButtons';
import ResetIcon from '../../components/ResetIcon';
import { mealPreferencesEnabled } from '../../features';
import { mealGoals, mealPreferences } from './mealPreferenceOptions';
import './MealMakerPreferencesSheet.css';

type MealMakerPreferencesSheetProps = {
    calories: number | undefined;
    proteinGrams: number | undefined;
    preferences: MealPreference[];
    onCaloriesChange: (value: number | undefined) => void;
    onProteinChange: (value: number | undefined) => void;
    onPreferencesChange: (value: MealPreference[]) => void;
    onClose: () => void;
};

/** Each step from 0 to the goal's ceiling, after "No preference". */
function wheelOptions({ step, max }: { step: number; max: number }) {
    return [
        { label: 'No preference', value: undefined },
        ...Array.from({ length: max / step + 1 }, (_, index) => {
            const value = index * step;
            return { label: value.toLocaleString(), value };
        }),
    ];
}

const calorieOptions = wheelOptions(mealGoals.calories);
const proteinOptions = wheelOptions(mealGoals.protein);

/**
 * The tap that folds a wheel away does only that. Folding shrinks the sheet
 * under the finger, so its click could land on the backdrop (closing the
 * sheet) or another control; and one on Clear all would clear what was just
 * chosen. Its click is dropped unless it ends where it began on something
 * else to press (another goal's row, ✓).
 */
function swallowFoldingClick(pressed: EventTarget | null) {
    const onClick = (event: MouseEvent) => {
        stop();
        if (
            event.target === pressed &&
            !(
                pressed instanceof Element &&
                pressed.closest('.meal-maker-goals-clear')
            )
        )
            return;
        event.preventDefault();
        event.stopPropagation();
    };
    // A press that never clicks (a scroll, a drag) lets the next one through.
    const stop = () => {
        window.removeEventListener('click', onClick, true);
        window.removeEventListener('pointerdown', stop, true);
    };
    window.addEventListener('click', onClick, true);
    setTimeout(() => window.addEventListener('pointerdown', stop, true));
}

export default function MealMakerPreferencesSheet({
    calories,
    proteinGrams,
    preferences,
    onCaloriesChange,
    onProteinChange,
    onPreferencesChange,
    onClose,
}: MealMakerPreferencesSheetProps) {
    const [activeGoal, setActiveGoal] = useState<'calories' | 'protein' | null>(
        null,
    );
    const [draftCalories, setDraftCalories] = useState(calories);
    const [draftProtein, setDraftProtein] = useState(proteinGrams);
    const [draftPreferences, setDraftPreferences] = useState(preferences);
    // Bumped by Clear all, so the wheels start again at "No preference".
    const [cleared, setCleared] = useState(0);
    const draft = useRef({ calories, proteinGrams, preferences });
    const pickerId = useId();
    const caloriesOpen = activeGoal === 'calories';
    const proteinOpen = activeGoal === 'protein';

    // An open wheel keeps the value it shows and folds away once a tap or
    // Tab lands anywhere outside its row and wheel.
    useEffect(() => {
        if (!activeGoal) return;
        const outside = (target: EventTarget | null) =>
            !(target instanceof Element) ||
            !target.closest(`[data-goal='${activeGoal}']`);
        const onPointerDown = (event: PointerEvent) => {
            if (!outside(event.target)) return;
            setActiveGoal(null);
            swallowFoldingClick(event.target);
        };
        const onFocusIn = (event: FocusEvent) => {
            if (outside(event.target)) setActiveGoal(null);
        };
        document.addEventListener('pointerdown', onPointerDown, true);
        document.addEventListener('focusin', onFocusIn);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown, true);
            document.removeEventListener('focusin', onFocusIn);
        };
    }, [activeGoal]);

    function changeCalories(value: number | undefined) {
        draft.current.calories = value;
        setDraftCalories(value);
    }

    function changeProtein(value: number | undefined) {
        draft.current.proteinGrams = value;
        setDraftProtein(value);
    }

    function togglePreference(preference: MealPreference) {
        const next = draft.current.preferences.includes(preference)
            ? draft.current.preferences.filter((item) => item !== preference)
            : [...draft.current.preferences, preference];
        draft.current.preferences = next;
        setDraftPreferences(next);
    }

    function clearAll() {
        draft.current = {
            calories: undefined,
            proteinGrams: undefined,
            preferences: [],
        };
        setDraftCalories(undefined);
        setDraftProtein(undefined);
        setDraftPreferences([]);
        setActiveGoal(null);
        setCleared((count) => count + 1);
    }

    const anySet =
        draftCalories !== undefined ||
        draftProtein !== undefined ||
        draftPreferences.length > 0;

    function finish() {
        onCaloriesChange(draft.current.calories);
        onProteinChange(draft.current.proteinGrams);
        onPreferencesChange(draft.current.preferences);
        onClose();
    }

    return (
        <SlidingSheet
            id="meal-maker-preferences-dialog"
            className="meal-maker-preferences-sheet"
            labelledBy="meal-maker-preferences-title"
            onClose={finish}
            header={
                <div className="meal-maker-preferences-sheet-heading">
                    <div className="meal-maker-preferences-sheet-title">
                        <h2 id="meal-maker-preferences-title">
                            Nutrition goals
                        </h2>
                        {/* Beside the title, well away from the ✓; faded,
                            not hidden, with nothing to clear. */}
                        <button
                            type="button"
                            className="action-icon-button meal-maker-goals-clear"
                            aria-label="Clear all goals"
                            title="Clear all goals"
                            disabled={!anySet}
                            data-resting={activeGoal !== null}
                            onClick={clearAll}
                        >
                            <ResetIcon />
                        </button>
                    </div>
                    <ConfirmButton label="Done" onClick={finish} />
                </div>
            }
        >
            <section
                className="meal-maker-goal-section"
                aria-labelledby="meal-maker-preferences-title"
            >
                <div className="meal-maker-goal-group">
                    <button
                        className="meal-maker-goal-row"
                        type="button"
                        aria-expanded={caloriesOpen}
                        aria-controls={`${pickerId}-calories`}
                        data-goal="calories"
                        onClick={() =>
                            setActiveGoal((goal) =>
                                goal === 'calories' ? null : 'calories',
                            )
                        }
                    >
                        <span>Calories</span>
                        <span
                            className="meal-maker-goal-row-value"
                            data-empty={draftCalories === undefined}
                        >
                            {draftCalories === undefined ? (
                                'No preference'
                            ) : (
                                <>
                                    {draftCalories.toLocaleString()}{' '}
                                    <small>kcal</small>
                                </>
                            )}
                        </span>
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="m7 10 5 5 5-5" />
                        </svg>
                    </button>
                    <div
                        id={`${pickerId}-calories`}
                        data-goal="calories"
                        className="meal-maker-wheel-panel"
                        data-open={caloriesOpen}
                        role="group"
                        aria-label="Choose calories"
                        aria-hidden={!caloriesOpen}
                        inert={!caloriesOpen}
                    >
                        <div className="meal-maker-wheel-panel-content">
                            <MealGoalWheel
                                key={cleared}
                                label="Calories"
                                options={calorieOptions}
                                initialValue={draftCalories}
                                active={caloriesOpen}
                                onValueChange={changeCalories}
                            />
                            {draftCalories !== undefined && (
                                <span className="meal-maker-wheel-unit">
                                    kcal
                                </span>
                            )}
                        </div>
                    </div>
                    <button
                        className="meal-maker-goal-row"
                        type="button"
                        aria-expanded={proteinOpen}
                        aria-controls={`${pickerId}-protein`}
                        data-goal="protein"
                        onClick={() =>
                            setActiveGoal((goal) =>
                                goal === 'protein' ? null : 'protein',
                            )
                        }
                    >
                        <span>Protein</span>
                        <span
                            className="meal-maker-goal-row-value"
                            data-empty={draftProtein === undefined}
                        >
                            {draftProtein === undefined ? (
                                'No preference'
                            ) : (
                                <>
                                    {draftProtein} <small>g</small>
                                </>
                            )}
                        </span>
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="m7 10 5 5 5-5" />
                        </svg>
                    </button>
                    <div
                        id={`${pickerId}-protein`}
                        data-goal="protein"
                        className="meal-maker-wheel-panel"
                        data-open={proteinOpen}
                        role="group"
                        aria-label="Choose protein in grams"
                        aria-hidden={!proteinOpen}
                        inert={!proteinOpen}
                    >
                        <div className="meal-maker-wheel-panel-content">
                            <MealGoalWheel
                                key={cleared}
                                label="Protein"
                                options={proteinOptions}
                                initialValue={draftProtein}
                                active={proteinOpen}
                                onValueChange={changeProtein}
                            />
                            {draftProtein !== undefined && (
                                <span className="meal-maker-wheel-unit">g</span>
                            )}
                        </div>
                    </div>
                </div>
            </section>
            {/* Hidden in production for now (see features.ts). */}
            {mealPreferencesEnabled() && (
                <section
                    className="meal-maker-chip-section"
                    aria-labelledby="meal-maker-chip-title"
                >
                    <h3 id="meal-maker-chip-title">Preferences</h3>
                    <div className="meal-maker-preference-chips">
                        {mealPreferences.map(({ id, label }) => {
                            const selected = draftPreferences.includes(id);
                            return (
                                <button
                                    type="button"
                                    key={id}
                                    aria-pressed={selected}
                                    className={selected ? 'selected' : ''}
                                    onClick={() => togglePreference(id)}
                                >
                                    {selected && (
                                        <span aria-hidden="true">✓</span>
                                    )}
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                </section>
            )}
        </SlidingSheet>
    );
}
