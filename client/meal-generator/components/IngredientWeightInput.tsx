interface IngredientWeightInputProps {
    value: string;
    name: string;
    onChange: (value: string) => void;
    onBlur: () => void;
    /** Enter moves on (e.g. to the next ingredient) instead of closing. */
    onEnter?: () => void;
    onFocus?: (input: HTMLInputElement) => void;
    /** A recipe food's amount, in half servings, instead of grams. */
    servings?: boolean;
}

export const IngredientWeightInput = ({
    value,
    name,
    onChange,
    onBlur,
    onEnter,
    onFocus,
    servings = false,
}: IngredientWeightInputProps) => {
    return (
        <input
            type="number"
            min="0"
            step={servings ? '0.5' : '5'}
            inputMode="decimal"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onBlur={onBlur}
            onFocus={(event) => onFocus?.(event.currentTarget)}
            enterKeyHint={onEnter ? 'next' : undefined}
            onKeyDown={(event) => {
                if (!onEnter || event.key !== 'Enter') return;
                event.preventDefault();
                onEnter();
            }}
            aria-label={
                servings ? `${name} servings` : `${name} weight in grams`
            }
        />
    );
};
