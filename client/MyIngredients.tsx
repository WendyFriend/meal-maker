import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { IngredientInfo, UserIngredient } from '../shared/types/types';
import IngredientThumbnail from './meal-generator/components/IngredientThumbnail';
import AddIngredientSheet from './components/AddIngredientSheet';
import IngredientCamera from './components/IngredientCamera';
import { LabelScanCamera } from './components/LabelScan';
import type { IngredientPhoto } from './AddIngredient';
import PullRefreshIndicator from './components/PullRefreshIndicator';
import { usePullToRefresh } from './hooks/usePullToRefresh';
import useSavedIngredientFoodIds from './hooks/useSavedIngredientFoodIds';
import { normalizeIngredientName } from './utils/Ingredient';
import './components/SavedCollection.css';
import { useCollectionSelection } from './hooks/useCollectionSelection';
import {
    CollectionTitle,
    SelectionActions,
    SelectionToggle,
} from './components/CollectionSelection';
import SwipeableCollectionRow from './components/SwipeableCollectionRow';
import SavedCollectionRow from './components/SavedCollectionRow';
import CollectionContextMenu from './components/CollectionContextMenu';
import { contextMenuPosition } from './components/contextMenuPosition';
import CollectionAddButton from './components/CollectionAddButton';
import FoodCardPicture from './components/FoodCardPicture';
import { useMediaQuery } from './hooks/useMediaQuery';
import { LISTING_QUERY } from './utils/breakpoints';
import { useUndoableDelete } from './hooks/useUndoableDelete';
import { useArrivals } from './hooks/useRowExit';
import { useFoodDatabaseSearch } from './hooks/useFoodDatabaseSearch';
import FoodLookupResults from './components/FoodLookupResults';
import IngredientNutritionSheet from './meal-generator/components/IngredientNutritionSheet';
import { ingredientDraftFromFoodSearch } from './services/foodSearchService';

type IngredientMenu = {
    ingredient: UserIngredient;
    trigger: HTMLButtonElement;
    x: number;
    y: number;
};

type MyIngredientsProps = {
    ingredients: UserIngredient[];
    onDeleteMany: (ids: string[]) => Promise<string[]>;
    onAdd: (ingredient?: IngredientInfo, photo?: IngredientPhoto) => void;
    onSaveFromDatabase: (ingredient: IngredientInfo) => Promise<UserIngredient>;
    onOpen: (ingredient: UserIngredient) => void;
    onEdit?: (ingredient: UserIngredient) => void;
    isActive?: boolean;
    refreshing?: boolean;
    refreshError?: string;
    onRefresh?: () => void;
};

/** A food card's line under its name: its calories, as a recipe card's. */
function FoodCardDetail({ ingredient }: { ingredient: UserIngredient }) {
    const { caloriesPer100g, servingWeight } = ingredient;
    if (typeof caloriesPer100g !== 'number')
        return <span>Nutrition unavailable</span>;
    return (
        <span className="collection-card-nutrition">
            <b>
                {Math.round(
                    servingWeight
                        ? (caloriesPer100g * servingWeight) / 100
                        : caloriesPer100g,
                )}{' '}
                kcal
            </b>
            {servingWeight ? ' per serving' : ' per 100 g'}
        </span>
    );
}

export default function MyIngredients({
    ingredients,
    onDeleteMany,
    onAdd,
    onSaveFromDatabase,
    onOpen,
    onEdit,
    isActive = true,
    refreshing = false,
    refreshError,
    onRefresh,
}: MyIngredientsProps) {
    const [search, setSearch] = useState('');
    // Wide screens: My Recipes' card grid (SavedCollection.css).
    const wide = useMediaQuery(LISTING_QUERY);
    const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
    const [ingredientMenu, setIngredientMenu] = useState<IngredientMenu | null>(
        null,
    );
    const [swipeError, setSwipeError] = useState<string>();
    // A database food opened from the search, to look at without adding.
    const [lookedUp, setLookedUp] = useState<IngredientInfo | null>(null);
    const [addMode, setAddMode] = useState<
        'choices' | 'search' | 'camera-food' | 'camera-label' | null
    >(null);
    const {
        rowRef,
        enterRows,
        exitClass,
        exitStyle,
        hiddenIds,
        remove,
        undoToast,
    } = useUndoableDelete<HTMLDivElement>({
        isActive,
        onHidden: () => setOpenSwipeId(null),
        commit: async (ids) => {
            const names = ingredients
                .filter(({ ingredientId }) => ids.includes(ingredientId))
                .map(({ name }) => name);
            try {
                const deleted = new Set(await onDeleteMany(ids));
                if (ids.some((id) => !deleted.has(id)))
                    throw new Error('Food was not removed.');
            } catch {
                setSwipeError(
                    `Could not delete ${names.join(', ') || 'food'}. Please try again.`,
                );
            }
        },
    });
    const visibleIngredients = ingredients.filter(
        ({ ingredientId }) => !hiddenIds.has(ingredientId),
    );
    const filteredIngredients = visibleIngredients.filter(({ name }) =>
        name.toLowerCase().includes(search.trim().toLowerCase()),
    );
    const legacyFoodIds = useSavedIngredientFoodIds(ingredients, isActive);
    const {
        selecting,
        selectedItems,
        allVisibleSelected,
        selectAllLabel,
        isSelected,
        selectableCount,
        startPress,
        movePress,
        endPress,
        clickItem,
        cancelSelection,
        selectFrom,
        toggleSelection,
        toggleVisible,
        deleteSelected,
        resetClickSuppression,
    } = useCollectionSelection({
        items: visibleIngredients,
        visibleItems: filteredIngredients,
        getId: (ingredient) => ingredient.ingredientId,
        onOpen: (ingredient) => {
            setOpenSwipeId(null);
            setIngredientMenu(null);
            onOpen(ingredient);
        },
        onDelete: (ids) => {
            setSwipeError(undefined);
            remove(
                ids,
                ids.length === 1
                    ? 'Food removed.'
                    : `${ids.length} foods removed.`,
            );
        },
        search,
        isActive,
        onSelectionStart: () => {
            setOpenSwipeId(null);
            setIngredientMenu(null);
        },
    });
    // Searching also looks the food up in the database, below the saved
    // matches, so any food's nutrition can be seen without adding it.
    const lookingUp = !selecting && search.trim().length >= 2;
    const database = useFoodDatabaseSearch(search, isActive && lookingUp, {
        quietSpinner: filteredIngredients.length > 0,
    });
    const savedNames = new Set(
        visibleIngredients.map(({ name }) => normalizeIngredientName(name)),
    );
    const databaseFoods = lookingUp
        ? database.foods.filter(
              ({ name, per100g }) =>
                  typeof per100g.kcal === 'number' &&
                  !savedNames.has(normalizeIngredientName(name)),
          )
        : [];
    // "No matching foods" only once the database has nothing either.
    const nothingFound =
        filteredIngredients.length === 0 &&
        (!lookingUp ||
            (database.settled && !database.error && !databaseFoods.length));
    // A food added opens up in the list.
    useArrivals(
        ingredients.map(({ ingredientId }) => ingredientId),
        enterRows,
        isActive,
    );
    const { containerRef, pullDistance } = usePullToRefresh({
        enabled: isActive && Boolean(onRefresh),
        disabled: selecting,
        refreshing,
        onRefresh: () => onRefresh?.(),
    });

    function deleteIngredient(ingredient: UserIngredient) {
        setIngredientMenu(null);
        setSwipeError(undefined);
        remove([ingredient.ingredientId], 'Food removed.');
    }

    function openMenu(
        ingredient: UserIngredient,
        trigger: HTMLButtonElement,
        x: number,
        y: number,
    ) {
        if (selecting || !isActive) return;
        setOpenSwipeId(null);
        setIngredientMenu({
            ingredient,
            trigger,
            ...contextMenuPosition(x, y),
        });
    }

    const searchField = (
        <div className="saved-collection-search-field">
            <span className="saved-collection-search-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                    <circle cx="10.8" cy="10.8" r="6.8" />
                    <path d="m16 16 4.2 4.2" />
                </svg>
            </span>
            <input
                className="saved-collection-search-input"
                type="search"
                value={search}
                onChange={(event) => {
                    setSearch(event.target.value);
                    setOpenSwipeId(null);
                    setIngredientMenu(null);
                }}
                placeholder="Search foods..."
                aria-label="Search foods"
            />
        </div>
    );
    const selectionActions = (
        <SelectionActions
            count={selectedItems.length}
            noun="food"
            allVisibleSelected={allVisibleSelected}
            toggleAllLabel={selectAllLabel}
            selectableCount={selectableCount}
            onToggleAll={toggleVisible}
            onDelete={deleteSelected}
            onCancel={cancelSelection}
        />
    );
    const newFoodButton = (
        <CollectionAddButton
            label="New food"
            onClick={() => setAddMode('choices')}
        />
    );

    return (
        <section
            ref={containerRef}
            className={`my-ingredients saved-collection${wide ? ' collection-wide' : ''}${isActive && onRefresh ? ' pull-refresh-active' : ''}`}
            aria-labelledby="my-ingredients-heading"
            hidden={!isActive}
            inert={!isActive}
            onKeyDown={(event) => {
                if (event.key === 'Escape' && selecting) {
                    event.preventDefault();
                    cancelSelection();
                }
            }}
        >
            {onRefresh && (
                <PullRefreshIndicator
                    distance={pullDistance}
                    refreshing={refreshing}
                    label="Refreshing foods"
                />
            )}
            <header className="saved-collection-intro">
                <div className="saved-collection-title">
                    <CollectionTitle
                        id="my-ingredients-heading"
                        title="My Foods"
                        selecting={selecting}
                        count={selectedItems.length}
                    />
                    {wide ? (
                        // Its count beside it in the shared chip, as on My
                        // Recipes.
                        !selecting &&
                        visibleIngredients.length > 0 && (
                            <span>
                                {visibleIngredients.length}{' '}
                                {visibleIngredients.length === 1
                                    ? 'food'
                                    : 'foods'}
                            </span>
                        )
                    ) : selecting ? (
                        selectionActions
                    ) : (
                        <div className="collection-title-actions">
                            {ingredients.length > 0 && (
                                <SelectionToggle
                                    selecting={false}
                                    noun="food"
                                    onClick={toggleSelection}
                                />
                            )}
                            {newFoodButton}
                        </div>
                    )}
                </div>
                {/* Wide screens: My Recipes' toolbar, search then New food
                    (the selection's actions take its place); selecting
                    starts from a card's hover check. */}
                {wide && (
                    <div className="collection-toolbar">
                        {searchField}
                        <div className="collection-toolbar-end">
                            <div
                                className="collection-toolbar-buttons"
                                inert={selecting}
                            >
                                {newFoodButton}
                            </div>
                            {selecting && selectionActions}
                        </div>
                    </div>
                )}
            </header>
            {!wide && searchField}
            {refreshError && (
                <div className="saved-collection-refresh-error" role="alert">
                    <span>{refreshError}</span>
                    <button type="button" onClick={onRefresh}>
                        Try again
                    </button>
                </div>
            )}
            {swipeError && (
                <p className="saved-collection-swipe-error" role="alert">
                    {swipeError}
                </p>
            )}
            {filteredIngredients.length > 0 ? (
                <div
                    className={`saved-collection-list${wide ? ' collection-grid' : ''}`}
                >
                    {filteredIngredients.map((ingredient) => {
                        const selected = isSelected(ingredient);
                        return (
                            <SwipeableCollectionRow
                                key={ingredient.ingredientId}
                                name={ingredient.name}
                                enabled={!wide && !selecting}
                                open={
                                    isActive &&
                                    !selecting &&
                                    openSwipeId === ingredient.ingredientId
                                }
                                onOpen={() =>
                                    setOpenSwipeId(ingredient.ingredientId)
                                }
                                onClose={() => setOpenSwipeId(null)}
                                onDelete={() => deleteIngredient(ingredient)}
                            >
                                <SavedCollectionRow
                                    rowRef={rowRef(ingredient.ingredientId)}
                                    className={exitClass(
                                        ingredient.ingredientId,
                                    )}
                                    style={exitStyle(ingredient.ingredientId)}
                                    id={`saved-ingredient-${ingredient.ingredientId}`}
                                    name={ingredient.name}
                                    detail={
                                        wide && (
                                            <FoodCardDetail
                                                ingredient={ingredient}
                                            />
                                        )
                                    }
                                    media={
                                        wide ? (
                                            <FoodCardPicture
                                                name={ingredient.name}
                                                photoUrl={ingredient.photoUrl}
                                                generic={
                                                    ingredient.servingWeight !==
                                                    undefined
                                                }
                                                fdcId={
                                                    ingredient.nutritionSource
                                                        ?.fdcId ??
                                                    legacyFoodIds[
                                                        normalizeIngredientName(
                                                            ingredient.name,
                                                        )
                                                    ]
                                                }
                                            />
                                        ) : (
                                            <IngredientThumbnail
                                                name={ingredient.name}
                                                size={64}
                                                photoUrl={ingredient.photoUrl}
                                                generic={
                                                    ingredient.servingWeight !==
                                                    undefined
                                                }
                                                fdcId={
                                                    ingredient.nutritionSource
                                                        ?.fdcId ??
                                                    legacyFoodIds[
                                                        normalizeIngredientName(
                                                            ingredient.name,
                                                        )
                                                    ]
                                                }
                                            />
                                        )
                                    }
                                    selecting={selecting}
                                    selected={selected}
                                    onPressStart={(event) =>
                                        startPress(event, ingredient)
                                    }
                                    onPressMove={movePress}
                                    onPressEnd={endPress}
                                    onActivate={() => clickItem(ingredient)}
                                    onKeyActivate={resetClickSuppression}
                                    onMenu={(trigger, x, y) =>
                                        openMenu(ingredient, trigger, x, y)
                                    }
                                    onQuickSelect={
                                        wide
                                            ? () => selectFrom(ingredient)
                                            : undefined
                                    }
                                />
                            </SwipeableCollectionRow>
                        );
                    })}
                </div>
            ) : (
                nothingFound && (
                    <div className="saved-collection-empty">
                        <div
                            className="saved-collection-empty-icon"
                            aria-hidden="true"
                        >
                            {visibleIngredients.length === 0 ? (
                                <svg viewBox="0 0 32 32" fill="none">
                                    <path d="M5 17h22c-.8 7-5 11-11 11S5.8 24 5 17Z" />
                                    <path d="M16 17V9m0 4c-4 0-6-2-6-6 4 0 6 2 6 6Zm0-2c0-4 2-6 6-6 0 4-2 6-6 6Z" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" fill="none">
                                    <circle cx="10.8" cy="10.8" r="6.8" />
                                    <path d="m16 16 4.2 4.2" />
                                </svg>
                            )}
                        </div>
                        <p className="saved-collection-empty-title">
                            {visibleIngredients.length === 0
                                ? 'No foods yet'
                                : 'No matching foods'}
                        </p>
                        <p className="saved-collection-empty-hint">
                            {visibleIngredients.length === 0
                                ? 'Add a food to start building your pantry.'
                                : 'Try a different search.'}
                        </p>
                    </div>
                )
            )}
            {lookingUp && (
                <FoodLookupResults
                    foods={databaseFoods}
                    wide={wide}
                    spinning={database.spinning}
                    error={database.error}
                    onRetry={database.retry}
                    onOpen={(food) =>
                        setLookedUp(ingredientDraftFromFoodSearch(food))
                    }
                />
            )}
            {isActive && lookedUp && (
                <IngredientNutritionSheet
                    ingredient={lookedUp}
                    onClose={() => setLookedUp(null)}
                />
            )}
            {isActive &&
                createPortal(
                    !selecting && (
                        <button
                            type="button"
                            className="floating-add-button saved-collection-add-button ingredients-add-button"
                            onClick={() => setAddMode('choices')}
                            aria-label="Add food"
                        >
                            <span aria-hidden="true">+</span>
                        </button>
                    ),
                    document.body,
                )}
            {isActive && ingredientMenu && !selecting && (
                <CollectionContextMenu
                    name={ingredientMenu.ingredient.name}
                    x={ingredientMenu.x}
                    y={ingredientMenu.y}
                    trigger={ingredientMenu.trigger}
                    onClose={() => setIngredientMenu(null)}
                    onEdit={() => {
                        if (onEdit) onEdit(ingredientMenu.ingredient);
                        else onOpen(ingredientMenu.ingredient);
                    }}
                    onDelete={() => deleteIngredient(ingredientMenu.ingredient)}
                />
            )}
            {isActive && (addMode === 'choices' || addMode === 'search') && (
                <AddIngredientSheet
                    key={addMode}
                    searching={addMode === 'search'}
                    onSearch={() => setAddMode('search')}
                    savedIngredients={ingredients}
                    onDatabaseAdd={onSaveFromDatabase}
                    onDatabaseRemove={async (ingredientId) => {
                        const deleted = await onDeleteMany([ingredientId]);
                        if (!deleted.includes(ingredientId))
                            throw new Error('Food was not removed.');
                    }}
                    onRefreshSavedIngredients={onRefresh}
                    onClose={() => setAddMode(null)}
                    onManual={() => {
                        setAddMode(null);
                        onAdd();
                    }}
                    onPhoto={() => setAddMode('camera-food')}
                    onScan={() => setAddMode('camera-label')}
                />
            )}
            {isActive && addMode === 'camera-food' && (
                <IngredientCamera
                    mode="food"
                    onClose={() => setAddMode(null)}
                    onContinue={(src) => {
                        setAddMode(null);
                        onAdd(undefined, { src, kind: 'food' });
                    }}
                />
            )}
            {isActive && addMode === 'camera-label' && (
                <LabelScanCamera
                    backLabel="Back to My Foods"
                    onClose={() => setAddMode(null)}
                    onPhoto={(src) => {
                        setAddMode(null);
                        onAdd(undefined, { src, kind: 'label' });
                    }}
                />
            )}
            {undoToast}
        </section>
    );
}
