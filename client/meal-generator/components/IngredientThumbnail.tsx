import { useContext, useState, type SyntheticEvent } from 'react';
import { IngredientCollectionContext } from '../../ingredients/IngredientCollectionContext';
import { getFoodThumbnailUrl } from '../../utils/foodThumbnail';
import { commonFoodId } from '../../utils/commonFoods';
import { savedFoodPhoto } from '../../utils/foodPicture';
import './IngredientThumbnail.css';

/** Marks a picture drawn (`data-loaded`), so a list can fade it in. */
const markLoaded = (event: SyntheticEvent<HTMLImageElement>) => {
    event.currentTarget.dataset.loaded = '';
};

export default function IngredientThumbnail({
    name,
    fdcId,
    size = 128,
    generic = false,
    photoUrl,
}: {
    name: string;
    fdcId?: number;
    /** Pixels, or 'full' (the picture as stored, unscaled) for a large
        tile such as a recipe card. */
    size?: 64 | 128 | 'full';
    /** The default bowl whatever the name, e.g. a recipe (no photo yet). */
    generic?: boolean;
    /** The user's own photo (a saved food or recipe); shown before any other. */
    photoUrl?: string;
}) {
    const [failedFdcIds, setFailedFdcIds] = useState<number[]>([]);
    const [failedPhoto, setFailedPhoto] = useState<string>();
    // A food saved in My Foods with a photo shows it wherever its name
    // appears, including meals logged before the photo was added.
    const saved = useContext(IngredientCollectionContext)?.ingredients;
    const photo = savedFoodPhoto(saved, name) ?? photoUrl;
    // Its own food's picture, else (none, or none drawn yet) the common
    // food its name means; failing both, the bowl.
    const usable = (id: number | undefined): id is number =>
        id !== undefined && !failedFdcIds.includes(id);
    const own = generic ? undefined : fdcId;
    const common = generic || usable(own) ? undefined : commonFoodId(name);
    const pictureId = usable(own) ? own : usable(common) ? common : undefined;

    if (photo && failedPhoto !== photo)
        return (
            <img
                className="meal-ingredient-thumbnail meal-ingredient-thumbnail-photo"
                src={photo}
                alt=""
                loading="lazy"
                decoding="async"
                onLoad={markLoaded}
                onError={() => setFailedPhoto(photo)}
            />
        );

    if (pictureId !== undefined)
        return (
            <img
                key={pictureId}
                className="meal-ingredient-thumbnail meal-ingredient-thumbnail-photo"
                src={getFoodThumbnailUrl(
                    pictureId,
                    size === 'full' ? undefined : size,
                )}
                alt=""
                loading="lazy"
                decoding="async"
                onLoad={markLoaded}
                onError={() =>
                    setFailedFdcIds((failed) => [...failed, pictureId])
                }
            />
        );

    return (
        <span
            className="meal-ingredient-thumbnail meal-ingredient-thumbnail-fallback"
            aria-hidden="true"
        >
            <svg viewBox="0 0 32 32" fill="none">
                <path d="M5 15h22c-1 7-5 11-11 11S6 22 5 15Zm5 12h12M12 6c-3 3 3 3 0 6m8-6c-3 3 3 3 0 6" />
            </svg>
        </span>
    );
}
