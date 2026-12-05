import type { PhotoSet } from '../../shared/types/types';
import PhotoPicker, { type PhotoActions } from './PhotoPicker';

/**
 * A recipe's photo (Recipe Detail, Create Recipe and a shared recipe): a
 * hero above the name once there is one (RecipeDetail.css); until then a
 * quiet "Add photo" line above the name, as Notion's "Add cover", rather
 * than a stand-in picture that says nothing about the recipe.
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
            actions={actions}
        />
    );
}
