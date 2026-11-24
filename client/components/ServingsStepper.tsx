import { formatServings } from '../utils/servings';
import './ServingsStepper.css';

/**
 * − value + for a count of servings (Apple's stepper: small changes in a
 * few taps). Whole steps; with a min below 1 (half a serving), 1 steps
 * down to it and back.
 */
export default function ServingsStepper({
    value,
    onChange,
    label,
    min = 1,
    max,
    disabled = false,
}: {
    value: number;
    onChange: (value: number) => void;
    /** What is counted, e.g. "Servings the recipe makes". */
    label: string;
    min?: number;
    max: number;
    disabled?: boolean;
}) {
    return (
        <div className="servings-stepper" role="group" aria-label={label}>
            <button
                type="button"
                aria-label={`Fewer, ${label.toLowerCase()}`}
                disabled={disabled || value <= min}
                onClick={() => onChange(Math.max(min, value - 1))}
            >
                −
            </button>
            <output aria-live="polite">{formatServings(value)}</output>
            <button
                type="button"
                aria-label={`More, ${label.toLowerCase()}`}
                disabled={disabled || value >= max}
                onClick={() =>
                    onChange(Math.min(max, value < 1 ? 1 : value + 1))
                }
            >
                +
            </button>
        </div>
    );
}
