import {
    useRef,
    useState,
    type Dispatch,
    type Ref,
    type SetStateAction,
} from 'react';
import type { MealPhoto } from '../mealPhotos';
import type {
    IngredientInfo,
    MealPreference,
    UserIngredient,
} from '../../../shared/types/types';
import emptyStateIllustration from '../../assets/meal-maker-empty-state.svg';
import LoadingSpinner from '../../components/LoadingSpinner';
import { useSmoothHeight } from '../../hooks/useSmoothLayout';
import IngredientInput from './IngredientInput';
import MealMakerPreferencesSheet from './MealMakerPreferencesSheet';
import PopularIngredients from './PopularIngredients';
import SelectedIngredients from './SelectedIngredients';
import { normalizeIngredientName } from '../../utils/Ingredient';
import './MealMakerForm.css';

type MealMakerFormProps = {
    ref?: Ref<HTMLDivElement>;
    ingredients: string[];
    savedIngredients: UserIngredient[];
    onIngredientsChange: (ingredients: string[]) => void;
    onIngredientNutritionSelected: (
        name: string,
        nutrition: IngredientInfo,
    ) => void;
    onRemoveIngredient: (ingredient: string) => void;
    /** The matched food's ID for a chip's picture, when known. */
    foodIdOf?: (ingredient: string) => number | undefined;
    /** Photos taken with Photo, shown with the chips they added. */
    photos?: MealPhoto[];
    onPhotosChange?: Dispatch<SetStateAction<MealPhoto[]>>;
    onOpenPhoto?: (id: string) => void;
    onRemovePhoto?: (id: string) => void;
    onIngredientClick: (index: number) => void;
    calories: number | undefined;
    onCaloriesChange: (calories: number | undefined) => void;
    proteinGrams: number | undefined;
    onProteinGramsChange: (proteinGrams: number | undefined) => void;
    preferences: MealPreference[];
    onPreferencesChange: (preferences: MealPreference[]) => void;
    generating: boolean;
    onCreate: () => void;
};

export default function MealMakerForm({
    ref,
    ingredients,
    savedIngredients,
    onIngredientsChange,
    onIngredientNutritionSelected,
    onRemoveIngredient,
    foodIdOf,
    photos = [],
    onPhotosChange,
    onOpenPhoto,
    onRemovePhoto,
    onIngredientClick,
    calories,
    onCaloriesChange,
    proteinGrams,
    onProteinGramsChange,
    preferences,
    onPreferencesChange,
    generating,
    onCreate,
}: MealMakerFormProps) {
    const [preferencesOpen, setPreferencesOpen] = useState(false);
    const hasSelection = ingredients.length > 0 || photos.length > 0;
    // The basket eases between its empty look and its first foods.
    const basketRef = useRef<HTMLDivElement>(null);
    useSmoothHeight(basketRef, hasSelection);
    const goalSummary = [
        calories === undefined
            ? undefined
            : `${calories.toLocaleString()} kcal`,
        proteinGrams === undefined ? undefined : `${proteinGrams} g protein`,
    ]
        .filter(Boolean)
        .join(' · ');

    return (
        <div className="meal-maker-form" ref={ref} tabIndex={-1}>
            <h1 className="meal-maker-form-title">
                What do you feel
                <br className="meal-maker-form-title-break" /> like today?
            </h1>
            <div className="meal-maker-fields">
                <section className="meal-maker-ingredients">
                    <IngredientInput
                        ingredients={ingredients}
                        savedIngredients={savedIngredients}
                        onChange={onIngredientsChange}
                        onIngredientNutritionSelected={
                            onIngredientNutritionSelected
                        }
                        onPhotosChange={onPhotosChange}
                    />
                    {/* Wide screens: "Your meal", a panel beside the
                        picker as a shop's basket, so adding a food grows it
                        and never moves the tiles being clicked. Phones see
                        its contents in the flow, as before. */}
                    <div className="meal-maker-basket" ref={basketRef}>
                        <h2 className="meal-maker-basket-title">Your meal</h2>
                        {hasSelection ? (
                            <SelectedIngredients
                                ingredients={ingredients}
                                photos={photos}
                                onOpenPhoto={onOpenPhoto}
                                onRemovePhoto={onRemovePhoto}
                                removeIngredient={onRemoveIngredient}
                                onIngredientClick={onIngredientClick}
                                isSaved={(name) =>
                                    savedIngredients.some(
                                        (saved) =>
                                            normalizeIngredientName(
                                                saved.name,
                                            ) === normalizeIngredientName(name),
                                    )
                                }
                                foodIdOf={foodIdOf}
                                onClear={() => onIngredientsChange([])}
                            />
                        ) : (
                            <div className="meal-maker-empty-state">
                                <img
                                    src={emptyStateIllustration}
                                    alt=""
                                    width="200"
                                    height="140"
                                />
                                <p>Add ingredients to get started</p>
                            </div>
                        )}
                    </div>
                    <PopularIngredients
                        ingredients={ingredients}
                        savedIngredients={savedIngredients}
                        onAdd={(name, nutrition) => {
                            onIngredientsChange([...ingredients, name]);
                            if (nutrition)
                                onIngredientNutritionSelected(name, nutrition);
                        }}
                        onRemove={onRemoveIngredient}
                    />
                </section>
            </div>
            <section className="meal-maker-preferences">
                <button
                    className="meal-maker-preferences-toggle"
                    type="button"
                    aria-expanded={preferencesOpen}
                    aria-controls={
                        preferencesOpen
                            ? 'meal-maker-preferences-dialog'
                            : undefined
                    }
                    onClick={() => setPreferencesOpen((open) => !open)}
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M4 6h16M4 12h16M4 18h16" />
                        <circle cx="9" cy="6" r="2" />
                        <circle cx="15" cy="12" r="2" />
                        <circle cx="8" cy="18" r="2" />
                    </svg>
                    <span className="meal-maker-preferences-copy">
                        <strong>
                            More preferences <span>(optional)</span>
                        </strong>
                        {goalSummary ? (
                            <small>{goalSummary}</small>
                        ) : (
                            // The search bar's segment on larger screens
                            // says what it adds, as Airbnb's "Add guests".
                            <small className="meal-maker-preferences-hint">
                                Add goals
                            </small>
                        )}
                    </span>
                    <svg
                        className="meal-maker-chevron"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                    >
                        <path d="m6 9 6 6 6-6" />
                    </svg>
                </button>
            </section>
            {preferencesOpen && (
                <MealMakerPreferencesSheet
                    calories={calories}
                    proteinGrams={proteinGrams}
                    preferences={preferences}
                    onCaloriesChange={onCaloriesChange}
                    onProteinChange={onProteinGramsChange}
                    onPreferencesChange={onPreferencesChange}
                    onClose={() => setPreferencesOpen(false)}
                />
            )}
            <div className="meal-maker-create-action">
                <button
                    type="button"
                    className="create-button meal-maker-create-button"
                    onClick={onCreate}
                    disabled={generating || ingredients.length === 0}
                >
                    {generating ? (
                        <>
                            <LoadingSpinner size="small" tone="inherit" />
                            Creating your meal…
                        </>
                    ) : (
                        <>
                            {/* Wide screens: Airbnb's coral search button,
                                a magnifier that grows its label once there
                                is something to look for. */}
                            <svg
                                className="meal-maker-create-icon"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                            >
                                <circle cx="11" cy="11" r="6.5" />
                                <path d="m16 16 4.5 4.5" />
                            </svg>
                            <span className="meal-maker-create-label">
                                See recipes
                            </span>
                            <span
                                className="meal-maker-create-arrow"
                                aria-hidden="true"
                            >
                                →
                            </span>
                        </>
                    )}
                </button>
            </div>
        </div>
    );
}
