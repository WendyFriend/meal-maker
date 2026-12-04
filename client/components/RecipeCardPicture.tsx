import { memo, useContext } from 'react';
import type { Recipe } from '../../shared/types/recipe';
import IngredientThumbnail from '../meal-generator/components/IngredientThumbnail';
import { IngredientCollectionContext } from '../ingredients/IngredientCollectionContext';
import {
    hasFoodPicture,
    ingredientPicture,
    savedFoodPhoto,
} from '../utils/foodPicture';
import defaultMealPhoto from '../assets/default-meal-photo.jpg';
import './RecipeCardPicture.css';

/** How many foods a recipe card without a photo shows. */
const FOODS_SHOWN = 4;

/**
 * A recipe card's square picture (My Recipes on wide screens): the
 * recipe's own photo, else its first foods that have pictures on a white
 * tile, as a shop shows a basket, else the default meal photo.
 */
function RecipeCardPicture({ recipe }: { recipe: Recipe }) {
    const saved = useContext(IngredientCollectionContext)?.ingredients;
    const foods = recipe.ingredients
        .map(ingredientPicture)
        .filter((food) =>
            hasFoodPicture({
                ...food,
                photoUrl: savedFoodPhoto(saved, food.name) ?? food.photoUrl,
            }),
        )
        .slice(0, FOODS_SHOWN);
    if (recipe.photoUrl || !foods.length)
        return (
            <span className="recipe-card-picture">
                <img
                    src={recipe.photoUrl ?? defaultMealPhoto}
                    alt=""
                    loading="lazy"
                    decoding="async"
                />
            </span>
        );
    return (
        <span className="recipe-card-picture" data-foods={foods.length}>
            {foods.map((food, index) => (
                // Food pictures have wide white margins of their own: each
                // is drawn larger than its cell (RecipeCardPicture.css).
                <span
                    key={`${food.name}-${index}`}
                    className="recipe-card-food"
                >
                    <IngredientThumbnail {...food} size="full" />
                </span>
            ))}
        </span>
    );
}

// Recipes are stable objects: a search keystroke or selection change in
// My Recipes never rebuilds an unchanged card's picture.
export default memo(RecipeCardPicture);
