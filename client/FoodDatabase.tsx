import { useState } from 'react';
import type { IngredientInfo } from '../shared/types/types';
import CollectionSearchField, {
    SearchIcon,
} from './components/CollectionSearchField';
import FoodLookupResults from './components/FoodLookupResults';
import { useFoodDatabaseSearch } from './hooks/useFoodDatabaseSearch';
import { useMediaQuery } from './hooks/useMediaQuery';
import IngredientNutritionSheet from './meal-generator/components/IngredientNutritionSheet';
import {
    ingredientDraftFromFoodSearch,
    type FoodSearchResult,
} from './services/foodSearchService';
import { LISTING_QUERY } from './utils/breakpoints';
import { browseFoods, FOOD_TAGS, type FoodTag } from './utils/browseFoods';
import './components/SavedCollection.css';
import './FoodDatabase.css';

/**
 * Foods for someone not signed in: My Foods' search into the food database
 * on its own, the same rows (cards on wide screens) opening a food's
 * nutrition; the sheet's ☆ asks for an account to save it. Before anything
 * is typed it shows everyday foods to browse, narrowed by tag pills
 * (Plant-based, High protein…) as a shop's categories.
 */
export default function FoodDatabase({
    onStarAuthRequired,
}: {
    onStarAuthRequired: () => boolean;
}) {
    const [search, setSearch] = useState('');
    const [tags, setTags] = useState<FoodTag[]>([]);
    const browsed = browseFoods(tags);
    const [lookedUp, setLookedUp] = useState<IngredientInfo | null>(null);
    const wide = useMediaQuery(LISTING_QUERY);
    // The search starts at two letters; until then the everyday foods stay.
    const lookingUp = search.trim().length >= 2;
    const browsing = !lookingUp;
    const database = useFoodDatabaseSearch(search, lookingUp);
    const foods = database.foods.filter(
        ({ per100g }) => typeof per100g.kcal === 'number',
    );
    const nothingFound =
        lookingUp && database.settled && !database.error && !foods.length;
    const openFood = (food: FoodSearchResult) =>
        setLookedUp(ingredientDraftFromFoodSearch(food));

    const searchField = (
        <CollectionSearchField
            value={search}
            onChange={setSearch}
            placeholder="Search foods..."
            label="Search foods"
        />
    );

    return (
        <section
            className={`my-ingredients food-database saved-collection${wide ? ' collection-wide' : ''}`}
            aria-labelledby="food-database-heading"
        >
            <header className="saved-collection-intro">
                <div className="saved-collection-title">
                    <h1 id="food-database-heading">Foods</h1>
                </div>
                {wide && (
                    <div className="collection-toolbar">{searchField}</div>
                )}
            </header>
            {!wide && searchField}
            {browsing && (
                <>
                    <div
                        className="food-database-tags"
                        role="group"
                        aria-label="Filter foods"
                    >
                        {FOOD_TAGS.map(({ id, label }) => (
                            <button
                                key={id}
                                type="button"
                                aria-pressed={tags.includes(id)}
                                onClick={() =>
                                    setTags((chosen) =>
                                        chosen.includes(id)
                                            ? chosen.filter((t) => t !== id)
                                            : [...chosen, id],
                                    )
                                }
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                    {/* Swapped in place (fading in) as the filters change. */}
                    <div
                        className="food-database-browse"
                        key={tags.join() || 'all'}
                    >
                        {browsed.length === 0 && (
                            <p className="food-database-none">
                                No everyday foods are all of these. Try fewer
                                filters, or search.
                            </p>
                        )}
                        <FoodLookupResults
                            title={
                                tags.length
                                    ? `${browsed.length} ${browsed.length === 1 ? 'food' : 'foods'}`
                                    : 'Everyday foods'
                            }
                            foods={browsed}
                            wide={wide}
                            spinning={false}
                            onRetry={database.retry}
                            onOpen={openFood}
                        />
                    </div>
                </>
            )}
            {nothingFound && (
                <div className="saved-collection-empty">
                    <div
                        className="saved-collection-empty-icon"
                        aria-hidden="true"
                    >
                        <SearchIcon />
                    </div>
                    <p className="saved-collection-empty-title">
                        No matching foods
                    </p>
                    <p className="saved-collection-empty-hint">
                        Try a different search.
                    </p>
                </div>
            )}
            {lookingUp && (
                <FoodLookupResults
                    foods={foods}
                    wide={wide}
                    spinning={database.spinning}
                    error={database.error}
                    onRetry={database.retry}
                    onOpen={openFood}
                />
            )}
            {lookedUp && (
                <IngredientNutritionSheet
                    ingredient={lookedUp}
                    onClose={() => setLookedUp(null)}
                    onStarAuthRequired={onStarAuthRequired}
                />
            )}
        </section>
    );
}
