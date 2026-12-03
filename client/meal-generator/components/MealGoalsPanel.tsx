import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
} from 'react';
import type { MealPreference } from '../../../shared/types/types';
import { mealPreferencesEnabled } from '../../features';
import { mealGoals, mealPreferences } from './mealPreferenceOptions';
import './MealGoalsPanel.css';

type Goal = {
    label: string;
    /** Under the label, as Airbnb's "Ages 13 or above". */
    hint: string;
    unit: string;
    /** The slider's range and step; typing reaches up to `max`. */
    step: number;
    min: number;
    sliderMax: number;
    max: number;
};

// The slider covers the usual range; typing reaches the ceiling.
const goals = {
    calories: {
        ...mealGoals.calories,
        hint: 'For this meal',
        min: 100,
        sliderMax: 1500,
    },
    protein: {
        ...mealGoals.protein,
        hint: 'Grams in this meal',
        min: 5,
        sliderMax: 100,
    },
} satisfies Record<string, Goal>;

/** Pixels of wheel scrolling that make one step (a mouse's notch). */
const WHEEL_NOTCH = 40;

const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, value));

/**
 * One goal as Airbnb's price filter: a box to type the number into (empty
 * means any), and a slider under it to drag, or to turn the mouse wheel
 * over, in steps. Changes apply at once.
 */
function GoalRow({
    goal,
    value,
    onChange,
}: {
    goal: Goal;
    value: number | undefined;
    onChange: (value: number | undefined) => void;
}) {
    const { label, hint, unit, step, min, sliderMax, max } = goal;
    const name = label.toLowerCase();
    const id = `meal-goal-${name}`;
    // What is typed, kept while the field is focused so "5" on the way to
    // "550" isn't rewritten under the caret.
    const [draft, setDraft] = useState<string | null>(null);
    const sliderRef = useRef<HTMLInputElement>(null);
    const latest = useRef({ value, onChange });
    useLayoutEffect(() => {
        latest.current = { value, onChange };
    });

    // The wheel steps the slider (not the page) while over it, which needs
    // a non-passive listener.
    useEffect(() => {
        const slider = sliderRef.current;
        if (!slider) return;
        // A trackpad sends many small deltas: add them up and step once per
        // notch's worth, so a flick is a few steps, not dozens of renders.
        let scrolled = 0;
        function onWheel(event: WheelEvent) {
            if (event.deltaY === 0) return;
            event.preventDefault();
            scrolled +=
                event.deltaMode === WheelEvent.DOM_DELTA_PIXEL
                    ? event.deltaY
                    : event.deltaY * WHEEL_NOTCH;
            if (Math.abs(scrolled) < WHEEL_NOTCH) return;
            const direction = scrolled < 0 ? 1 : -1;
            scrolled = 0;
            const { value, onChange } = latest.current;
            const from = value ?? min - step;
            const next = Math.round((from + direction * step) / step) * step;
            onChange(next < min ? undefined : clamp(next, min, sliderMax));
        }
        slider.addEventListener('wheel', onWheel, { passive: false });
        return () => slider.removeEventListener('wheel', onWheel);
    }, [min, step, sliderMax]);

    function type(text: string) {
        const digits = text.replace(/[^\d]/g, '').slice(0, 4);
        setDraft(digits);
        if (digits === '') onChange(undefined);
        else onChange(Math.min(max, Number(digits)));
    }

    const shown = draft ?? (value === undefined ? '' : String(value));
    const fill =
        value === undefined
            ? 0
            : ((clamp(value, min, sliderMax) - min) / (sliderMax - min)) * 100;

    return (
        <div className="meal-goal-row" role="group" aria-label={label}>
            <label className="meal-goal-row-copy" htmlFor={id}>
                <strong>{label}</strong>
                <span>{hint}</span>
            </label>
            <div className="meal-goal-field" data-empty={shown === ''}>
                <input
                    id={id}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="Any"
                    value={shown}
                    aria-label={`${label} in ${unit}`}
                    onChange={(event) => type(event.target.value)}
                    onFocus={(event) => event.target.select()}
                    onBlur={() => {
                        setDraft(null);
                        if (value !== undefined && value < min) onChange(min);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') event.currentTarget.blur();
                        if (
                            event.key !== 'ArrowUp' &&
                            event.key !== 'ArrowDown'
                        )
                            return;
                        event.preventDefault();
                        setDraft(null);
                        const up = event.key === 'ArrowUp';
                        if (value === undefined) {
                            if (up) onChange(min);
                            return;
                        }
                        const next = value + (up ? step : -step);
                        onChange(
                            next < min ? undefined : clamp(next, min, max),
                        );
                    }}
                />
                <span aria-hidden="true">{unit}</span>
            </div>
            <div
                className="meal-goal-slider"
                style={{ '--fill': `${fill}%` } as CSSProperties}
                data-empty={value === undefined}
            >
                <input
                    ref={sliderRef}
                    type="range"
                    min={min}
                    max={sliderMax}
                    step={step}
                    value={
                        value === undefined ? min : clamp(value, min, sliderMax)
                    }
                    aria-label={`${label} slider`}
                    aria-valuetext={
                        value === undefined
                            ? 'Any'
                            : `${value.toLocaleString()} ${unit}`
                    }
                    onChange={(event) => {
                        setDraft(null);
                        onChange(Number(event.target.value));
                    }}
                />
                <div className="meal-goal-slider-scale" aria-hidden="true">
                    <span>{min.toLocaleString()}</span>
                    <span>{sliderMax.toLocaleString()}+</span>
                </div>
            </div>
        </div>
    );
}

/**
 * Wide screens: the goals drop from the search bar's segment, as Airbnb's
 * filters: per goal a number to type and a slider to drag or scroll (no
 * wheel picker, which suits a thumb, not a mouse). Changes apply at once
 * and show in the bar; a click outside closes it. Phones keep
 * `MealMakerPreferencesSheet`.
 */
export default function MealGoalsPanel({
    id,
    open,
    calories,
    proteinGrams,
    preferences,
    onCaloriesChange,
    onProteinChange,
    onPreferencesChange,
}: {
    id: string;
    open: boolean;
    calories: number | undefined;
    proteinGrams: number | undefined;
    preferences: MealPreference[];
    onCaloriesChange: (value: number | undefined) => void;
    onProteinChange: (value: number | undefined) => void;
    onPreferencesChange: (value: MealPreference[]) => void;
}) {
    const anySet =
        calories !== undefined ||
        proteinGrams !== undefined ||
        preferences.length > 0;
    return (
        <div
            id={id}
            className="meal-goals-panel"
            role="group"
            aria-label="More preferences"
            data-open={open}
            inert={!open}
        >
            <p className="meal-goals-intro">
                Type a number or drag the slider.
            </p>
            <GoalRow
                goal={goals.calories}
                value={calories}
                onChange={onCaloriesChange}
            />
            <GoalRow
                goal={goals.protein}
                value={proteinGrams}
                onChange={onProteinChange}
            />
            {/* Hidden in production for now (see features.ts). */}
            {mealPreferencesEnabled() && (
                <div
                    className="meal-goal-row meal-goal-preferences"
                    role="group"
                    aria-label="Preferences"
                >
                    <div className="meal-goal-row-copy">
                        <strong>Preferences</strong>
                    </div>
                    <div className="meal-goal-pills">
                        {mealPreferences.map(({ id: preference, label }) => {
                            const selected = preferences.includes(preference);
                            return (
                                <button
                                    key={preference}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() =>
                                        onPreferencesChange(
                                            selected
                                                ? preferences.filter(
                                                      (item) =>
                                                          item !== preference,
                                                  )
                                                : [...preferences, preference],
                                        )
                                    }
                                >
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
            <div className="meal-goals-footer">
                <button
                    type="button"
                    className="meal-goals-clear"
                    disabled={!anySet}
                    onClick={() => {
                        onCaloriesChange(undefined);
                        onProteinChange(undefined);
                        onPreferencesChange([]);
                    }}
                >
                    Clear all
                </button>
            </div>
        </div>
    );
}
