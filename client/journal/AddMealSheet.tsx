import { useEffect, useMemo, useRef, useState } from 'react';
import type { Recipe } from '../../shared/types/recipe';
import SlidingSheet from '../components/SlidingSheet';
import {
    ActionSheetHeading,
    ActionSheetOptions,
} from '../components/ActionSheet';
import LoadingSpinner from '../components/LoadingSpinner';
import { getRecipes } from '../services/recipeService';
import { totalNutrition } from '../utils/nutrition';
import { recipeServings, servingPortion } from '../utils/servings';
import { PortionPicker } from './PortionPicker';
import RecipeCardPicture from '../components/RecipeCardPicture';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useSmoothHeight } from '../hooks/useSmoothLayout';
import { LISTING_QUERY } from '../utils/breakpoints';
import './AddMealSheet.css';

type Choice = 'recipes' | 'manual';

const choices: {
    id: Choice;
    label: string;
    symbol: 'recipe' | 'edit';
}[] = [
    { id: 'recipes', label: 'Choose from My Recipes', symbol: 'recipe' },
    { id: 'manual', label: 'Create New Meal', symbol: 'edit' },
];

/**
 * Bottom sheet behind My Diary's "Add meal": pick a saved recipe (its
 * ingredients are copied into the plan) or enter a meal by hand.
 */
export default function AddMealSheet({
    onClose,
    onAddRecipe,
    onManual,
}: {
    onClose: () => void;
    /**
     * Adds a copy of the recipe (`eaten` of its servings) to the plan;
     * reject to keep the sheet open.
     */
    onAddRecipe: (recipe: Recipe, eaten: number) => Promise<void>;
    onManual: () => void;
}) {
    const [view, setView] = useState<'choices' | 'recipes'>('choices');
    // A batch recipe asks how many servings were eaten first.
    const [portionRecipe, setPortionRecipe] = useState<Recipe>();
    const [adding, setAdding] = useState(false);
    const [portionError, setPortionError] = useState('');
    // Wide screens: an Airbnb-style dialog, its recipes a grid of cards as
    // on My Recipes; its height eases between the choices and the recipes.
    const wide = useMediaQuery(LISTING_QUERY);
    const body = useRef<HTMLDivElement>(null);
    useSmoothHeight(body, `${view}-${portionRecipe ? 'portion' : ''}`);

    async function addPortion(recipe: Recipe, eaten: number) {
        setAdding(true);
        setPortionError('');
        try {
            await onAddRecipe(recipe, eaten);
        } catch {
            setPortionError(`Could not add ${recipe.recipeName}. Try again.`);
            setAdding(false);
        }
    }

    return (
        <SlidingSheet
            className={`action-sheet add-meal-sheet${view === 'recipes' ? ' add-meal-sheet-recipes' : ''}${wide ? ' action-sheet-wide add-meal-sheet-wide' : ''}`}
            labelledBy="add-meal-sheet-title"
            onClose={onClose}
            header={
                <ActionSheetHeading
                    id="add-meal-sheet-title"
                    title={view === 'recipes' ? 'My Recipes' : 'Add Meal'}
                    closeLabel={
                        view === 'recipes'
                            ? 'Close My Recipes'
                            : 'Close add meal'
                    }
                    onClose={onClose}
                />
            }
        >
            <div ref={body} className="add-meal-sheet-body">
                {view === 'choices' ? (
                    <ActionSheetOptions
                        options={choices}
                        onChoose={(choice) => {
                            if (choice === 'recipes') setView('recipes');
                            else onManual();
                        }}
                    />
                ) : portionRecipe ? (
                    <div className="add-meal-portion">
                        {wide && <RecipeCardPicture recipe={portionRecipe} />}
                        <PortionPicker
                            recipeName={portionRecipe.recipeName}
                            ingredients={portionRecipe.ingredients}
                            servings={recipeServings(portionRecipe.servings)}
                            busy={adding}
                            error={portionError}
                            onAdd={(eaten) =>
                                void addPortion(portionRecipe, eaten)
                            }
                        />
                    </div>
                ) : (
                    <RecipePicker
                        wide={wide}
                        onAddRecipe={(recipe) => onAddRecipe(recipe, 1)}
                        onChoosePortion={setPortionRecipe}
                    />
                )}
            </div>
        </SlidingSheet>
    );
}

function RecipePicker({
    wide,
    onAddRecipe,
    onChoosePortion,
}: {
    wide: boolean;
    onAddRecipe: (recipe: Recipe) => Promise<void>;
    onChoosePortion: (recipe: Recipe) => void;
}) {
    const [search, setSearch] = useState('');
    const [recipes, setRecipes] = useState<Recipe[]>();
    const [loadError, setLoadError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [addingId, setAddingId] = useState<string>();
    const [addError, setAddError] = useState('');

    useEffect(() => {
        let active = true;
        getRecipes()
            .then((saved) => {
                if (!active) return;
                setRecipes(saved);
                setLoadError('');
            })
            .catch(() => {
                if (active) setLoadError('Could not load your recipes.');
            });
        return () => {
            active = false;
        };
    }, [attempt]);

    const query = search.trim().toLowerCase();
    const shown = useMemo(
        () =>
            !recipes || !query
                ? recipes
                : recipes.filter(
                      (recipe) =>
                          recipe.recipeName.toLowerCase().includes(query) ||
                          recipe.ingredients.some((ingredient) =>
                              ingredient.name.toLowerCase().includes(query),
                          ),
                  ),
        [recipes, query],
    );

    async function add(recipe: Recipe) {
        if (addingId) return;
        if (recipeServings(recipe.servings) > 1) return onChoosePortion(recipe);
        setAddingId(recipe.id ?? recipe.recipeName);
        setAddError('');
        try {
            await onAddRecipe(recipe);
        } catch {
            setAddError(`Could not add ${recipe.recipeName}. Try again.`);
            setAddingId(undefined);
        }
    }

    if (loadError)
        return (
            <div className="add-meal-recipes-message" role="alert">
                <p>{loadError}</p>
                <button
                    type="button"
                    onClick={() => {
                        setLoadError('');
                        setAttempt((value) => value + 1);
                    }}
                >
                    Try again
                </button>
            </div>
        );
    if (!recipes)
        return (
            <div className="add-meal-recipes-message" role="status">
                <LoadingSpinner size="small" />
                <span>Loading recipes</span>
            </div>
        );
    if (!recipes.length)
        return (
            <p className="add-meal-recipes-message">
                No saved recipes yet. Save one from Meal Maker or My Recipes.
            </p>
        );
    if (wide && shown)
        return (
            <div className="add-meal-recipe-browser">
                <label className="add-meal-recipe-search">
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <circle cx="10.8" cy="10.8" r="6.8" />
                        <path d="m16 16 4.2 4.2" />
                    </svg>
                    <input
                        type="search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search recipes"
                        aria-label="Search recipes"
                    />
                </label>
                {addError && (
                    <p className="add-meal-recipes-error" role="alert">
                        {addError}
                    </p>
                )}
                {shown.length ? (
                    <ul
                        className="add-meal-recipe-grid"
                        aria-label="Saved recipes"
                    >
                        {shown.map((recipe) => {
                            const key = recipe.id ?? recipe.recipeName;
                            const servings = recipeServings(recipe.servings);
                            const calories = Math.round(
                                totalNutrition(
                                    servingPortion(
                                        recipe.ingredients,
                                        1,
                                        servings,
                                    ),
                                ).calories,
                            );
                            const adding = addingId === key;
                            const count = recipe.ingredients.length;
                            return (
                                <li key={key}>
                                    <button
                                        type="button"
                                        aria-label={`Add ${recipe.recipeName}`}
                                        aria-busy={adding || undefined}
                                        disabled={Boolean(addingId)}
                                        onClick={() => void add(recipe)}
                                    >
                                        <span className="add-meal-recipe-card-picture">
                                            <RecipeCardPicture
                                                recipe={recipe}
                                            />
                                            <span
                                                className="add-meal-recipe-card-add"
                                                aria-hidden="true"
                                            >
                                                {adding ? (
                                                    <LoadingSpinner
                                                        size="small"
                                                        tone="inherit"
                                                    />
                                                ) : (
                                                    '+'
                                                )}
                                            </span>
                                        </span>
                                        <strong>{recipe.recipeName}</strong>
                                        <small>
                                            {count}{' '}
                                            {count === 1
                                                ? 'ingredient'
                                                : 'ingredients'}
                                        </small>
                                        {Number.isFinite(calories) && (
                                            <small>
                                                <b>{calories} kcal</b>
                                                {servings > 1 && ' per serving'}
                                            </small>
                                        )}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <p className="add-meal-recipes-message">
                        No recipes match “{search.trim()}”.
                    </p>
                )}
            </div>
        );
    return (
        <>
            {addError && (
                <p className="add-meal-recipes-error" role="alert">
                    {addError}
                </p>
            )}
            <ul className="add-meal-recipes" aria-label="Saved recipes">
                {recipes.map((recipe) => {
                    const key = recipe.id ?? recipe.recipeName;
                    const servings = recipeServings(recipe.servings);
                    const calories = Math.round(
                        totalNutrition(
                            servingPortion(recipe.ingredients, 1, servings),
                        ).calories,
                    );
                    const adding = addingId === key;
                    return (
                        <li key={key}>
                            <button
                                type="button"
                                aria-label={`Add ${recipe.recipeName}`}
                                aria-busy={adding || undefined}
                                disabled={Boolean(addingId)}
                                onClick={() => void add(recipe)}
                            >
                                {/* As My Recipes' rows: its photo, else its
                                    foods' pictures. */}
                                <span className="add-meal-recipe-picture">
                                    <RecipeCardPicture
                                        recipe={recipe}
                                        compact
                                    />
                                </span>
                                <span className="add-meal-recipe-info">
                                    <strong>{recipe.recipeName}</strong>
                                    <small>
                                        {servings > 1
                                            ? `${servings} servings`
                                            : `${recipe.ingredients.length} ${
                                                  recipe.ingredients.length ===
                                                  1
                                                      ? 'ingredient'
                                                      : 'ingredients'
                                              }`}
                                        {Number.isFinite(calories) &&
                                            ` · ${calories} kcal${servings > 1 ? ' each' : ''}`}
                                    </small>
                                </span>
                                {adding ? (
                                    <LoadingSpinner
                                        size="small"
                                        tone="inherit"
                                    />
                                ) : (
                                    <span
                                        className="add-meal-recipe-plus"
                                        aria-hidden="true"
                                    >
                                        +
                                    </span>
                                )}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </>
    );
}
