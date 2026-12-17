import type { ReactNode } from 'react';
import type { FoodSearchResult } from '../services/foodSearchService';
import IngredientThumbnail from '../meal-generator/components/IngredientThumbnail';
import FoodCardPicture from './FoodCardPicture';
import LoadingSpinner from './LoadingSpinner';
import SavedCollectionRow from './SavedCollectionRow';

const noop = () => undefined;

const kcalDetail = (food: FoodSearchResult) => (
    <span className="collection-card-nutrition">
        <b>{Math.round(food.per100g.kcal ?? 0)} kcal</b> per 100 g
    </span>
);

/**
 * My Foods' search reaching past the saved foods, as Apple Music's library
 * search goes on into the catalogue: the database's foods under a quiet
 * "Food database" label, in My Foods' own rows (cards on wide screens),
 * each opening its nutrition to look at without adding it (its ☆ saves).
 */
export default function FoodLookupResults<
    Food extends FoodSearchResult = FoodSearchResult,
>({
    foods,
    wide,
    spinning,
    error,
    onRetry,
    onOpen,
    title = 'Food database',
    detail = kcalDetail,
}: {
    foods: Food[];
    wide: boolean;
    spinning: boolean;
    error?: string;
    onRetry: () => void;
    onOpen: (food: Food) => void;
    title?: string;
    /** The line under a food's name: its calories per 100 g by default. */
    detail?: (food: Food) => ReactNode;
}) {
    if (!foods.length && !spinning && !error) return null;
    return (
        <section className="food-lookup" aria-labelledby="food-lookup-title">
            <h2 id="food-lookup-title" className="food-lookup-title">
                {title}
            </h2>
            {foods.length > 0 && (
                <div
                    className={`saved-collection-list${wide ? ' collection-grid' : ''}`}
                >
                    {foods.map((food) => (
                        <SavedCollectionRow
                            key={food.fdcId}
                            name={food.name}
                            detail={detail(food)}
                            media={
                                wide ? (
                                    <FoodCardPicture
                                        name={food.name}
                                        fdcId={food.fdcId}
                                    />
                                ) : (
                                    <IngredientThumbnail
                                        name={food.name}
                                        size={64}
                                        fdcId={food.fdcId}
                                    />
                                )
                            }
                            selecting={false}
                            selected={false}
                            onPressStart={noop}
                            onPressMove={noop}
                            onPressEnd={noop}
                            onActivate={() => onOpen(food)}
                            onKeyActivate={noop}
                            onMenu={noop}
                        />
                    ))}
                </div>
            )}
            {spinning && !foods.length && (
                <div
                    className="food-lookup-status"
                    role="status"
                    aria-label="Searching the food database"
                >
                    <LoadingSpinner size="medium" />
                </div>
            )}
            {error && (
                <p className="food-lookup-status" role="alert">
                    {error}{' '}
                    <button type="button" onClick={onRetry}>
                        Try again
                    </button>
                </p>
            )}
        </section>
    );
}
