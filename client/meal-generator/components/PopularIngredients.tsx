import { useMemo, useState } from 'react';
import type {
    IngredientInfo,
    UserIngredient,
} from '../../../shared/types/types';
import useSavedIngredientFoodIds from '../../hooks/useSavedIngredientFoodIds';
import { normalizeIngredientName } from '../../utils/Ingredient';
import { commonQuickAddIngredients } from './commonQuickAddIngredients';
import IngredientThumbnail from './IngredientThumbnail';
import {
    groupQuickAddIngredients,
    type QuickAddOption,
} from './quickAddIngredients';
import './PopularIngredients.css';

/** Everyday foods with a picture in the local thumbnail atlas, in order. */
const POPULAR = [
    'Eggs',
    'Chicken breast',
    'Tofu',
    'Chickpeas',
    'Lentils',
    'Brown rice',
    'Oats',
    'Tomato',
    'Spinach',
    'Broccoli',
    'Carrots',
    'Mushrooms',
];

const shelves = [
    { id: 'popular', label: 'Popular' },
    { id: 'saved', label: 'My Foods' },
    { id: 'vegetables', label: 'Veggies' },
    { id: 'proteins', label: 'Protein' },
    { id: 'grains', label: 'Grains' },
    { id: 'nuts-seeds', label: 'Nuts & Seeds' },
] as const;

type Shelf = (typeof shelves)[number]['id'];

const curated = new Map(
    Object.values(commonQuickAddIngredients)
        .flat()
        .map((food) => [normalizeIngredientName(food.name), food]),
);

/**
 * Wide screens: the ingredient picker under the search bar, as Airbnb lays
 * out its categories and SuperCook its pantry: shelves (Popular, My Foods,
 * then food groups) of picture tiles. As in SuperCook's pantry, Instacart
 * and Uber Eats, a picked tile stays where it is with a tick (added with
 * curated nutrition when there is some, so nothing is looked up); tapping
 * it again takes it out. Nothing on the
 * shelf moves. Phones use the Favourites sheet instead.
 */
export default function PopularIngredients({
    ingredients,
    savedIngredients,
    onAdd,
    onRemove,
}: {
    ingredients: string[];
    savedIngredients: UserIngredient[];
    onAdd: (name: string, nutrition?: IngredientInfo) => void;
    /** Takes out an ingredient, by the name it was added under. */
    onRemove: (ingredient: string) => void;
}) {
    const [shelf, setShelf] = useState<Shelf>('popular');
    const groups = useMemo(
        () => groupQuickAddIngredients(savedIngredients),
        [savedIngredients],
    );
    // Older saved foods lack a food ID for their picture; only look them
    // up once My Foods is shown.
    const legacyFoodIds = useSavedIngredientFoodIds(
        savedIngredients,
        shelf === 'saved',
    );
    const added = new Map(
        ingredients.map((name) => [normalizeIngredientName(name), name]),
    );
    const options: QuickAddOption[] =
        shelf === 'popular'
            ? POPULAR.map((name) => ({ id: name, name }))
            : groups[shelf];

    return (
        <section
            className="popular-ingredients"
            aria-labelledby="popular-ingredients-title"
        >
            <h2
                id="popular-ingredients-title"
                className="popular-ingredients-title"
            >
                Add ingredients
            </h2>
            <div
                className="popular-ingredients-shelves"
                role="group"
                aria-label="Ingredient categories"
            >
                {shelves.map(({ id, label }) => (
                    <button
                        key={id}
                        type="button"
                        className="popular-ingredients-shelf"
                        aria-pressed={shelf === id}
                        onClick={() => setShelf(id)}
                    >
                        <span data-label={label}>{label}</span>
                    </button>
                ))}
            </div>
            {options.length > 0 ? (
                <ul key={shelf}>
                    {options.map((option) => {
                        const key = normalizeIngredientName(option.name);
                        const fdcId =
                            option.fdcId ??
                            (shelf === 'saved'
                                ? legacyFoodIds[key]
                                : undefined);
                        const addedAs = added.get(key);
                        return (
                            <li key={option.id}>
                                <button
                                    type="button"
                                    className="popular-ingredient"
                                    aria-label={option.name}
                                    aria-pressed={addedAs !== undefined}
                                    title={
                                        addedAs === undefined
                                            ? `Add ${option.name}`
                                            : `Remove ${option.name}`
                                    }
                                    onClick={() =>
                                        addedAs === undefined
                                            ? onAdd(
                                                  option.name,
                                                  curated.get(key),
                                              )
                                            : onRemove(addedAs)
                                    }
                                >
                                    <IngredientThumbnail
                                        name={option.name}
                                        fdcId={fdcId}
                                    />
                                    <span className="popular-ingredient-name">
                                        {option.name}
                                    </span>
                                    <svg
                                        className="popular-ingredient-tick"
                                        viewBox="0 0 24 24"
                                        aria-hidden="true"
                                    >
                                        <path d="m6.5 12.5 3.5 3.5 7.5-8" />
                                    </svg>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <p key={shelf} className="popular-ingredients-empty">
                    Foods you save to My Foods appear here.
                </p>
            )}
        </section>
    );
}
