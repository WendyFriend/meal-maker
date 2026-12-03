import { useLayoutEffect, useRef, useState } from 'react';
import LoadingSpinner from '../../components/LoadingSpinner';
import { SavedName } from '../../components/SavedMark';
import { normalizeIngredientName } from '../../utils/Ingredient';
import type { MealPhoto } from '../mealPhotos';
import IngredientThumbnail from './IngredientThumbnail';
import {
    afterGlide,
    useFlipChildren,
    useSmoothHeight,
} from '../../hooks/useSmoothLayout';
import './SelectedIngredients.css';

type SelectedIngredientsProps = {
    ingredients: string[];
    /**
     * Shown above the chips, in place of the chips of the foods found in
     * them; tapping one opens it.
     */
    photos?: MealPhoto[];
    onOpenPhoto?: (id: string) => void;
    /** Removes a photo with the foods found in it. */
    onRemovePhoto?: (id: string) => void;
    /**
     * Lists a photo's foods under it (wide screens' basket, which has the
     * room), rather than leaving them behind the photo.
     */
    photoFoods?: boolean;
    /** The ✕ that clears every chip (off where it would mean more). */
    showClearAll?: boolean;
    /** Accessible name of the chips. */
    label?: string;
    removeIngredient: (ingredient: string) => void;
    onIngredientClick: (index: number) => void;
    onClear: () => void;
    /** Marks chips that are in My Foods with a ★. */
    isSaved?: (ingredient: string) => boolean;
    /**
     * The matched food's ID, for the small picture that starts each chip
     * (an input chip's avatar, as Material's), so chips read at a glance.
     */
    foodIdOf?: (ingredient: string) => number | undefined;
};

/**
 * A photo taken with Photo, standing in for the foods found in it (their
 * count in the corner); tapping it opens them, and its ✕ removes it with
 * them, like a chip's. While read, a spinner covers it.
 */
function PhotoTile({
    photo,
    count,
    cover = false,
    onOpen,
    onRemove,
}: {
    photo: MealPhoto;
    count: number;
    /**
     * The photo across its foods' card: shown whole with a blurred copy
     * filling the sides, its count spelled out.
     */
    cover?: boolean;
    onOpen?: () => void;
    onRemove?: () => void;
}) {
    const [removing, setRemoving] = useState(false);
    const image = (
        <>
            {cover && (
                <img
                    className="ingredient-photo-backdrop"
                    src={photo.src}
                    alt=""
                />
            )}
            <img className="ingredient-photo-image" src={photo.src} alt="" />
        </>
    );
    if (photo.scanning)
        return (
            <span
                className="ingredient-photo-tile ingredient-photo-tile-scanning"
                role="img"
                aria-label="Photo being read"
            >
                {image}
                <LoadingSpinner size="small" tone="inherit" />
            </span>
        );
    const foods = count === 1 ? '1 food' : `${count} foods`;
    return (
        <span
            className={`ingredient-photo-item${removing ? ' ingredient-chip-wrapper-deleting' : ''}`}
            onAnimationEnd={(event) => {
                if (
                    removing &&
                    event.target === event.currentTarget &&
                    event.animationName === 'ingredient-chip-delete-out'
                )
                    onRemove?.();
            }}
        >
            <button
                type="button"
                className="ingredient-photo-tile"
                aria-label={`Photo, ${foods}`}
                title="See foods in this photo"
                onClick={onOpen}
                disabled={removing}
            >
                {image}
                <span className="ingredient-photo-count" aria-hidden="true">
                    {count}
                    {cover &&
                        `${count === 1 ? ' food' : ' foods'} in this photo`}
                </span>
            </button>
            {onRemove && (
                <button
                    type="button"
                    className="ingredient-photo-remove"
                    aria-label={`Remove photo and its ${foods}`}
                    title="Remove photo"
                    disabled={removing}
                    onClick={() => {
                        if (
                            window.matchMedia(
                                '(prefers-reduced-motion: reduce)',
                            ).matches
                        )
                            onRemove();
                        else setRemoving(true);
                    }}
                >
                    <svg
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        focusable="false"
                    >
                        <path d="M7 7l10 10M17 7L7 17" />
                    </svg>
                </button>
            )}
        </span>
    );
}

export default function SelectedIngredients({
    ingredients,
    photos = [],
    onOpenPhoto,
    onRemovePhoto,
    photoFoods = false,
    showClearAll = true,
    label = 'Selected ingredient list',
    removeIngredient,
    onIngredientClick,
    onClear,
    isSaved,
    foodIdOf,
}: SelectedIngredientsProps) {
    const chipsRef = useRef<HTMLDivElement>(null);
    const sectionRef = useRef<HTMLElement>(null);
    // Chips glide to their places and the card eases to a new row's
    // height, so adding or removing one never jumps.
    const layoutKey = `${ingredients.join('\n')}|${photos
        .map((photo) => `${photo.id}${photo.scanning ? '…' : ''}`)
        .join()}`;
    useFlipChildren(chipsRef, layoutKey);
    useSmoothHeight(sectionRef, layoutKey);
    const previousCount = useRef(ingredients.length);
    useLayoutEffect(() => {
        const chips = chipsRef.current;
        const section = sectionRef.current;
        if (chips && section && ingredients.length > previousCount.current) {
            // Reveal new chips without scrolling the form or moving focus,
            // once the card has grown (only a full card scrolls).
            afterGlide(section, () => {
                chips.scrollTop = chips.scrollHeight;
            });
        }
        previousCount.current = ingredients.length;
    }, [ingredients.length]);
    const [deletingIngredient, setDeletingIngredient] = useState<string | null>(
        null,
    );
    function handleDeleteIngredient(ingredient: string) {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            removeIngredient(ingredient);
            return;
        }
        setDeletingIngredient(ingredient);
    }

    function handleClearAll() {
        setDeletingIngredient(null);
        onClear();
    }

    function handleDeleteAnimationEnd(
        event: React.AnimationEvent<HTMLDivElement>,
        ingredient: string,
    ) {
        if (
            event.target !== event.currentTarget ||
            event.animationName !== 'ingredient-chip-delete-out' ||
            deletingIngredient !== ingredient
        ) {
            return;
        }

        removeIngredient(ingredient);
        setDeletingIngredient(null);
    }

    // A photo's foods are shown by the photo, not as chips.
    const keys = ingredients.map(normalizeIngredientName);
    // Each food under the first photo it was found in.
    const inPhoto = new Map<string, string>();
    const counts = new Map<string, number>();
    for (const photo of photos) {
        const own = new Set(photo.ingredients.map(normalizeIngredientName));
        for (const key of own)
            if (!inPhoto.has(key)) inPhoto.set(key, photo.id);
        counts.set(photo.id, keys.filter((key) => own.has(key)).length);
    }
    // The chips listed under each photo (wide screens).
    const photoChips = new Map<string, number[]>();
    keys.forEach((key, index) => {
        const photoId = inPhoto.get(key);
        if (photoId)
            photoChips.set(photoId, [
                ...(photoChips.get(photoId) ?? []),
                index,
            ]);
    });

    function chip(ingredient: string, index: number) {
        const isDeleting = deletingIngredient === ingredient;

        return (
            <div
                key={ingredient}
                data-flip-id={ingredient}
                className={`ingredient-chip-wrapper ${
                    isDeleting ? 'ingredient-chip-wrapper-deleting' : ''
                }`}
                onAnimationEnd={(event) =>
                    handleDeleteAnimationEnd(event, ingredient)
                }
            >
                <span className="ingredient-chip">
                    <button
                        type="button"
                        className="ingredient-chip-label"
                        onClick={() => onIngredientClick(index)}
                        aria-label={`Edit nutrition for ${ingredient}${isSaved?.(ingredient) ? ', saved' : ''}`}
                        disabled={isDeleting}
                    >
                        <span
                            className="ingredient-chip-picture"
                            aria-hidden="true"
                        >
                            <IngredientThumbnail
                                name={ingredient}
                                fdcId={foodIdOf?.(ingredient)}
                                size={64}
                            />
                        </span>
                        <SavedName
                            name={ingredient}
                            saved={isSaved?.(ingredient) ?? false}
                        />
                    </button>
                    <button
                        type="button"
                        className="ingredient-chip-delete"
                        onClick={() => handleDeleteIngredient(ingredient)}
                        aria-label={`Remove ${ingredient}`}
                        disabled={isDeleting}
                    >
                        <svg
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            focusable="false"
                        >
                            <path d="M6 6l12 12M18 6L6 18" />
                        </svg>
                    </button>
                </span>
            </div>
        );
    }

    function photoTile(photo: MealPhoto) {
        return (
            <PhotoTile
                key={photo.id}
                photo={photo}
                count={counts.get(photo.id) ?? 0}
                cover={photoFoods}
                onOpen={() => onOpenPhoto?.(photo.id)}
                onRemove={
                    onRemovePhoto ? () => onRemovePhoto(photo.id) : undefined
                }
            />
        );
    }

    return (
        <section
            ref={sectionRef}
            className="selected-ingredients"
            aria-label="Selected ingredients"
        >
            <div
                className="ingredient-chips"
                ref={chipsRef}
                role="group"
                aria-label={label}
                tabIndex={0}
            >
                {photos.length > 0 &&
                    (photoFoods ? (
                        // Each photo with its foods listed under it.
                        photos.map((photo) => (
                            <div
                                key={photo.id}
                                className="ingredient-photo-group"
                            >
                                <div className="ingredient-photos">
                                    {photoTile(photo)}
                                </div>
                                {photoChips
                                    .get(photo.id)
                                    ?.map((index) =>
                                        chip(ingredients[index], index),
                                    )}
                            </div>
                        ))
                    ) : (
                        <div className="ingredient-photos">
                            {photos.map(photoTile)}
                        </div>
                    ))}
                {ingredients.length === 0 && photos.length === 0 && (
                    <p className="ingredient-chips-empty">
                        Ingredients you add will appear here.
                    </p>
                )}
                {ingredients.map((ingredient, index) =>
                    inPhoto.has(keys[index]) ? null : chip(ingredient, index),
                )}
                {showClearAll && ingredients.length > 0 && (
                    <button
                        type="button"
                        data-flip-id="clear-all"
                        className="ingredient-clear-all-button ingredient-clear-all-chip"
                        onClick={handleClearAll}
                        aria-label="Clear all selected ingredients"
                        title="Clear all selected ingredients"
                    >
                        <span aria-hidden="true">×</span>
                    </button>
                )}
            </div>
        </section>
    );
}
