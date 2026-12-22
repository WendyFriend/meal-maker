import { useState, type ReactNode } from 'react';
import type { IngredientInfo, UserIngredient } from '../shared/types/types';
import SavedCollectionRow from './components/SavedCollectionRow';
import FoodCardPicture from './components/FoodCardPicture';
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
import IngredientThumbnail from './meal-generator/components/IngredientThumbnail';
import { LISTING_QUERY } from './utils/breakpoints';
import {
    browseFoods,
    FOOD_TAGS,
    isRichTag,
    RICH_TAGS,
    type BrowsedFood,
    type FoodTag,
} from './utils/browseFoods';
import { amountText, nutrientFacts } from './utils/nutrientFoods';
import './meal-generator/components/nutrientColors.css';
import './components/SavedCollection.css';
import './FoodDatabase.css';

/**
 * Foods for someone not signed in: My Foods' search into the food database
 * on its own, the same rows (cards on wide screens) opening a food's
 * nutrition; the sheet's ☆ keeps it on this device (`savedFoods`, listed
 * first as My Foods), moved to the account on sign-up. Before anything
 * is typed it shows everyday foods to browse, narrowed by tag pills
 * (Plant-based, High protein…) as a shop's categories.
 */
export default function FoodDatabase({
    savedFoods = [],
    onStarAuthRequired,
    notice,
}: {
    /** A quiet line at the end of the page (a guest's Log in). */
    notice?: ReactNode;
    /** Foods starred on this device. */
    savedFoods?: UserIngredient[];
    /** Asks for an account instead of starring (when none is kept here). */
    onStarAuthRequired?: () => boolean;
}) {
    const [search, setSearch] = useState('');
    const [tags, setTags] = useState<FoodTag[]>([]);
    const browsed = browseFoods(tags);
    const rich = RICH_TAGS.find(({ id }) => tags.includes(id));
    // The richest food shown fills its bar; the others by how much less.
    const most = Math.max(0, ...browsed.map((food) => food.rich?.amount ?? 0));
    const count = `${browsed.length} ${browsed.length === 1 ? 'food' : 'foods'}`;
    const heading = !tags.length
        ? 'Everyday foods'
        : rich
          ? `${count} · most ${nutrientFacts(rich.nutrient).name} per serving`
          : count;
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
            {browsing && savedFoods.length > 0 && (
                <section
                    className="food-lookup"
                    aria-labelledby="device-foods-title"
                >
                    <h2 id="device-foods-title" className="food-lookup-title">
                        My Foods
                    </h2>
                    <div
                        className={`saved-collection-list${wide ? ' collection-grid' : ''}`}
                    >
                        {savedFoods.map((food) => (
                            <SavedCollectionRow
                                key={food.ingredientId}
                                name={food.name}
                                detail={
                                    <span className="collection-card-nutrition">
                                        <b>
                                            {Math.round(food.caloriesPer100g)}{' '}
                                            kcal
                                        </b>{' '}
                                        per 100 g
                                    </span>
                                }
                                media={
                                    wide ? (
                                        <FoodCardPicture
                                            name={food.name}
                                            fdcId={food.nutritionSource?.fdcId}
                                        />
                                    ) : (
                                        <IngredientThumbnail
                                            name={food.name}
                                            size={64}
                                            fdcId={food.nutritionSource?.fdcId}
                                        />
                                    )
                                }
                                selecting={false}
                                selected={false}
                                onPressStart={noop}
                                onPressMove={noop}
                                onPressEnd={noop}
                                onActivate={() => setLookedUp(food)}
                                onKeyActivate={noop}
                                onMenu={noop}
                            />
                        ))}
                    </div>
                </section>
            )}
            {browsing && (
                <>
                    <div
                        className="food-database-tags"
                        role="group"
                        aria-label="Filter foods"
                    >
                        {[...FOOD_TAGS, ...RICH_TAGS].map(({ id, label }) => (
                            <button
                                key={id}
                                type="button"
                                aria-pressed={tags.includes(id)}
                                onClick={() =>
                                    setTags((chosen) => toggleTag(chosen, id))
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
                        data-nutrient={rich?.nutrient}
                    >
                        {browsed.length === 0 && (
                            <NoMatches
                                tags={tags}
                                onClear={() => setTags([])}
                            />
                        )}
                        <FoodLookupResults
                            title={heading}
                            foods={browsed}
                            detail={
                                rich
                                    ? (food) => richDetail(food, most)
                                    : undefined
                            }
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
            {notice}
        </section>
    );
}

const noop = () => undefined;

/**
 * A tag chosen or let go. The mineral tags each set the order, so one of
 * them replaces another rather than combining.
 */
function toggleTag(chosen: FoodTag[], id: FoodTag) {
    if (chosen.includes(id)) return chosen.filter((tag) => tag !== id);
    return [
        ...(isRichTag(id) ? chosen.filter((tag) => !isRichTag(tag)) : chosen),
        id,
    ];
}

/**
 * "4.42 mg iron per ½ cup", in place of the calories, over a bar in the
 * nutrient's colour against the richest food listed, so the foods'
 * levels compare at a glance.
 */
function richDetail({ rich }: BrowsedFood, most: number) {
    if (!rich) return null;
    const share = most ? (rich.amount / most) * 100 : 0;
    return (
        <>
            <span className="collection-card-nutrition">
                <b>
                    {amountText(rich.amount)} {rich.unit} {rich.name}
                </b>{' '}
                per {rich.serving}
            </span>
            <span className="food-database-level" aria-hidden="true">
                <span style={{ width: `${share}%` }} />
            </span>
        </>
    );
}

/**
 * No food has every chosen tag, as Airbnb's "No exact matches": a picture
 * of one food for each tag (what each would have shown alone, fanned like
 * cards), and a way to remove them all.
 */
function NoMatches({
    tags,
    onClear,
}: {
    tags: FoodTag[];
    onClear: () => void;
}) {
    const pictures: BrowsedFood[] = [];
    for (const tag of tags.slice(0, 3)) {
        const food = browseFoods([tag]).find(
            ({ fdcId }) => !pictures.some((shown) => shown.fdcId === fdcId),
        );
        if (food) pictures.push(food);
    }
    return (
        <div className="food-database-none" role="status">
            <div
                className="food-database-none-pictures"
                data-count={pictures.length}
                aria-hidden="true"
            >
                {pictures.map((food) => (
                    <span key={food.fdcId}>
                        <IngredientThumbnail
                            name={food.name}
                            fdcId={food.fdcId}
                            size={128}
                        />
                    </span>
                ))}
            </div>
            <p className="saved-collection-empty-title">No exact matches</p>
            <button type="button" onClick={onClear}>
                Remove all filters
            </button>
        </div>
    );
}
