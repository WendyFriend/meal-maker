import { MAX_SERVINGS } from '../utils/servings';
import ServingsStepper from './ServingsStepper';
import './RecipeServings.css';

/**
 * How many servings the recipe makes, as a row above the
 * ingredients: the stepper changes it at once.
 */
export default function RecipeServings({
    servings,
    onChange,
    disabled = false,
}: {
    servings: number;
    onChange: (servings: number) => void;
    disabled?: boolean;
}) {
    return (
        // Styled like the Ingredients header below it.
        <div className="meal-section-header recipe-servings">
            <h3>Servings</h3>
            <ServingsStepper
                label="Servings the recipe makes"
                value={servings}
                onChange={onChange}
                max={MAX_SERVINGS}
                disabled={disabled}
            />
        </div>
    );
}
