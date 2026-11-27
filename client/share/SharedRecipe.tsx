import type { Recipe } from '../../shared/types/recipe';
import type { UserIngredient } from '../../shared/types/types';
import defaultMealPhoto from '../assets/default-meal-photo.jpg';
import IngredientListEditor from '../components/IngredientListEditor';
import PhotoPicker from '../components/PhotoPicker';
import RecipeSeasonings from '../components/RecipeSeasonings';
import MealResult from '../meal-generator/components/MealResult';
import { photoList } from '../services/photoService';
import { calorieScale } from '../utils/nutrition';
import { toMeal } from '../utils/recipeMeal';
import { recipeServings } from '../utils/servings';
import '../RecipeDetail.css';

const noChange = () => {};
/** Stable, so the read-only list never sees a new one. */
const NO_SAVED_INGREDIENTS: UserIngredient[] = [];

/** A shared recipe: Recipe Detail's layout with nothing to edit. */
export default function SharedRecipe({ recipe }: { recipe: Recipe }) {
    const servings = recipeServings(recipe.servings);
    const meal = toMeal(recipe);
    return (
        <div className="recipe-detail shared-recipe">
            <MealResult
                summaryVariant="card"
                meal={meal}
                onChange={noChange}
                showBookmark={false}
                showJournalButton={false}
                showWeightControls={false}
                showPartialNutrition
                servings={servings}
                photo={
                    photoList(recipe).length > 0 && (
                        <PhotoPicker
                            className="meal-result-photo"
                            label="recipe"
                            photos={recipe}
                            placeholder={
                                <img
                                    className="meal-ingredient-thumbnail meal-ingredient-thumbnail-photo"
                                    src={defaultMealPhoto}
                                    alt=""
                                />
                            }
                        />
                    )
                }
                ingredientList={
                    <IngredientListEditor
                        ingredients={meal.ingredients}
                        editing={false}
                        onChange={noChange}
                        savedIngredients={NO_SAVED_INGREDIENTS}
                        calorieScale={calorieScale(meal.ingredients)}
                    />
                }
                afterIngredients={
                    meal.seasonings?.length ? (
                        <RecipeSeasonings
                            seasonings={meal.seasonings}
                            editing={false}
                        />
                    ) : undefined
                }
            />
        </div>
    );
}
