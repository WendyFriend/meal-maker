import type { PhotoSet } from '../../shared/types/types';
import defaultMealPhoto from '../assets/default-meal-photo.jpg';
import PhotoPicker, { type PhotoActions } from './PhotoPicker';

/**
 * A recipe's photo before its name (Recipe Detail, Create Recipe and a
 * shared recipe): the default meal picture until there is one, then a hero
 * above the name (RecipeDetail.css).
 */
export default function RecipePhotoPicker({
    photos,
    actions,
    disabled,
}: {
    photos: PhotoSet;
    /** Without it, view only. */
    actions?: PhotoActions;
    disabled?: boolean;
}) {
    return (
        <PhotoPicker
            className="meal-result-photo"
            label="recipe"
            photos={photos}
            disabled={disabled}
            placeholder={
                <img
                    className="meal-ingredient-thumbnail meal-ingredient-thumbnail-photo"
                    src={defaultMealPhoto}
                    alt=""
                />
            }
            actions={actions}
        />
    );
}
