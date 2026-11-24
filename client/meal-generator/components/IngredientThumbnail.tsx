import { useContext, useState } from 'react';
import { IngredientCollectionContext } from '../../ingredients/IngredientCollectionContext';
import thumbnails from '../../assets/ingredients/ingredient-thumbnails.png';
import { getFoodThumbnailUrl } from '../../utils/foodThumbnail';
import { normalizeIngredientName } from '../../utils/Ingredient';
import './IngredientThumbnail.css';

// Row-major order in the 4 × 4 thumbnail atlas. Match whole words so, for
// example, "eggplant" doesn't receive an egg photo.
const thumbnailAliases: readonly (readonly string[])[] = [
    ['tofu'],
    ['broccoli'],
    ['carrot', 'carrots'],
    ['brown rice'],
    ['chickpea', 'chickpeas', 'chick peas', 'garbanzo'],
    ['tahini', 'sesame paste'],
    ['lemon', 'lemons'],
    ['garlic'],
    ['spinach'],
    ['tomato', 'tomatoes'],
    ['chicken'],
    ['egg', 'eggs'],
    ['oat', 'oats', 'oatmeal'],
    ['pumpkin'],
    ['lentil', 'lentils'],
    ['mushroom', 'mushrooms'],
];

export default function IngredientThumbnail({
    name,
    fdcId,
    size = 128,
    generic = false,
    photoUrl,
}: {
    name: string;
    fdcId?: number;
    size?: 64 | 128;
    /** The default bowl whatever the name, e.g. a recipe (no photo yet). */
    generic?: boolean;
    /** The user's own photo (a saved food or recipe); shown before any other. */
    photoUrl?: string;
}) {
    const [failedFdcId, setFailedFdcId] = useState<number>();
    const [failedPhoto, setFailedPhoto] = useState<string>();
    // A food saved in My Foods with a photo shows it wherever its name
    // appears, including meals logged before the photo was added.
    const saved = useContext(IngredientCollectionContext)?.ingredients;
    const key = normalizeIngredientName(name);
    const photo =
        saved?.find(
            (food) =>
                food.photoUrl && normalizeIngredientName(food.name) === key,
        )?.photoUrl ?? photoUrl;
    const words = ` ${normalizeIngredientName(name).replace(/[^a-z0-9]+/g, ' ')} `;
    const isPantryProduct = /\b(oil|stock|broth|powder|flour)\b/.test(words);
    const index =
        generic || isPantryProduct
            ? -1
            : thumbnailAliases.findIndex((aliases) =>
                  aliases.some((alias) => words.includes(` ${alias} `)),
              );

    if (photo && failedPhoto !== photo)
        return (
            <img
                className="meal-ingredient-thumbnail meal-ingredient-thumbnail-photo"
                src={photo}
                alt=""
                loading="lazy"
                decoding="async"
                onError={() => setFailedPhoto(photo)}
            />
        );

    // Many foods have no picture yet; those 404 and use the local thumbnail.
    if (!generic && fdcId !== undefined && failedFdcId !== fdcId) {
        return (
            <img
                className="meal-ingredient-thumbnail meal-ingredient-thumbnail-photo"
                src={getFoodThumbnailUrl(fdcId, size)}
                alt=""
                loading="lazy"
                decoding="async"
                onError={() => setFailedFdcId(fdcId)}
            />
        );
    }

    return index >= 0 ? (
        <span
            className="meal-ingredient-thumbnail"
            aria-hidden="true"
            style={{
                backgroundImage: `url(${thumbnails})`,
                backgroundPosition: `${((index % 4) / 3) * 100}% ${(Math.floor(index / 4) / 3) * 100}%`,
            }}
        />
    ) : (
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
