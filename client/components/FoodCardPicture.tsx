import { memo } from 'react';
import IngredientThumbnail from '../meal-generator/components/IngredientThumbnail';
import './RecipeCardPicture.css';

/**
 * A saved food's square card picture (My Foods on wide screens), in the
 * recipe card's frame (RecipeCardPicture.css): the user's own photo filling
 * it, else the food's picture on the white tile.
 */
function FoodCardPicture({
    name,
    photoUrl,
    fdcId,
    generic,
}: {
    name: string;
    photoUrl?: string;
    fdcId?: number;
    /** A food added by servings: the default bowl. */
    generic?: boolean;
}) {
    if (photoUrl)
        return (
            <span className="recipe-card-picture">
                <img src={photoUrl} alt="" loading="lazy" decoding="async" />
            </span>
        );
    return (
        <span className="recipe-card-picture" data-foods={1}>
            <span className="recipe-card-food">
                <IngredientThumbnail
                    name={name}
                    fdcId={fdcId}
                    generic={generic}
                    size="full"
                />
            </span>
        </span>
    );
}

export default memo(FoodCardPicture);
