interface IngredientWeightInputProps {
    value: string;
    name: string;
    onChange: (value: string) => void;
    onBlur: () => void;
    /** Enter moves on (e.g. to the next ingredient) instead of closing. */
    onEnter?: () => void;
    onFocus?: (input: HTMLInputElement) => void;
    /** The amount's unit: grams, servings (a recipe food) or pieces. */
    unit?: 'g' | 'srv' | 'pc';
}

export const IngredientWeightInput = ({
    value,
    name,
    onChange,
    onBlur,
    onEnter,
    onFocus,
    unit = 'g',
}: IngredientWeightInputProps) => {
    return (
        <input
            type="number"
            min="0"
            // Any amount is valid (a recipe can call for 2 g of yeast): the
            // − / + steppers have their own steps, and a stepped field
            // would make the browser refuse anything between them on save.
            step="any"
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
                unit === 'g'
                    ? `${name} weight in grams`
                    : `${name} ${unit === 'srv' ? 'servings' : 'pieces'}`
            }
        />
    );
};
