import { useState } from 'react';
import type { UserIngredient } from '../../shared/types/types';
import type { JournalEntry } from '../../shared/types/journal';
import IngredientListEditor from '../components/IngredientListEditor';
import IngredientSectionRow from '../components/IngredientSectionRow';
import DiaryViewTabs, { type DiaryView } from '../journal/DiaryViewTabs';
import { combineFoods } from '../journal/foodList';
import MealTotal from '../journal/MealTotal';
import { displayDay } from '../journal/nutrition';
import MealMicronutrients from '../meal-generator/components/MealMicronutrients';
import NutritionOverview from '../meal-generator/components/NutritionOverview';
import {
    calorieScale,
    hasUnavailableNutrition,
    knownNutritionIngredients,
    macroPercentages,
    totalFiber,
    totalNutrition,
} from '../utils/nutrition';
import '../components/SavedCollection.css';
import '../MyJournal.css';

const noChange = () => {};
/** Stable, so the read-only list never sees a new one. */
const NO_SAVED_INGREDIENTS: UserIngredient[] = [];

/**
 * A shared day, laid out as My Diary is (same parts and classes): the date,
 * the day's nutrition, then Meals (open, each with its foods and total),
 * Food List and Key nutrients. Read-only: meals only open and close.
 */
export default function SharedDay({
    day,
    entries,
}: {
    day: string;
    entries: JournalEntry[];
}) {
    const [view, setView] = useState<DiaryView>('meals');
    const [closed, setClosed] = useState<string[]>([]);
    const ingredients = entries.flatMap((entry) => entry.ingredients);
    const known = knownNutritionIngredients(ingredients);
    const incomplete = hasUnavailableNutrition(ingredients);
    const fiber = totalFiber(ingredients);
    const scale = calorieScale(ingredients);
    const foods = combineFoods(ingredients);
    return (
        <section
            className="my-journal saved-collection shared-day"
            aria-labelledby="shared-day-title"
        >
            <header className="saved-collection-intro">
                <div className="saved-collection-title journal-title-row">
                    <h1 id="shared-day-title">My Diary</h1>
                </div>
                <div className="journal-date-row">
                    <span className="journal-date">
                        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <rect x="3" y="5" width="18" height="16" rx="2" />
                            <path d="M7 3v4m10-4v4M3 10h18" />
                        </svg>
                        <span>{displayDay(day)}</span>
                    </span>
                </div>
            </header>
            <NutritionOverview
                ariaLabel="Daily nutrition summary"
                className="journal-day-summary-overview"
                nutrition={totalNutrition(known)}
                fiber={
                    ingredients.length
                        ? fiber
                        : { ...fiber, available: true, hasKnown: true }
                }
                percentages={macroPercentages(known)}
                incomplete={incomplete}
                partial={incomplete && known.length > 0}
                empty={ingredients.length === 0}
            />
            <DiaryViewTabs view={view} onChange={setView} idPrefix="shared" />
            <div
                id="shared-meals-panel"
                role="tabpanel"
                aria-labelledby="shared-meals-tab"
                hidden={view !== 'meals'}
            >
                {entries.length ? (
                    <ol className="journal-meals">
                        {entries.map((entry, index) => {
                            const expanded = !closed.includes(entry.id);
                            return (
                                <li
                                    key={entry.id}
                                    className="journal-meal-card"
                                    data-expanded={expanded}
                                >
                                    <div className="journal-meal-row">
                                        <button
                                            type="button"
                                            className="journal-meal-toggle"
                                            aria-label={`Meal ${index + 1}, ${entry.mealName}`}
                                            aria-expanded={expanded}
                                            aria-controls={`shared-meal-${entry.id}`}
                                            onClick={() =>
                                                setClosed((ids) =>
                                                    expanded
                                                        ? [...ids, entry.id]
                                                        : ids.filter(
                                                              (id) =>
                                                                  id !==
                                                                  entry.id,
                                                          ),
                                                )
                                            }
                                        >
                                            <svg
                                                className="journal-meal-chevron"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                aria-hidden="true"
                                            >
                                                <path d="m6 9 6 6 6-6" />
                                            </svg>
                                        </button>
                                        <span
                                            className="journal-meal-label"
                                            aria-hidden="true"
                                        >
                                            <small>Meal {index + 1}</small>
                                            <strong>{entry.mealName}</strong>
                                        </span>
                                    </div>
                                    <div
                                        className="journal-meal-expand"
                                        id={`shared-meal-${entry.id}`}
                                        data-open={expanded}
                                        aria-hidden={!expanded}
                                        inert={!expanded}
                                    >
                                        <div className="journal-meal-expand-inner">
                                            <div className="journal-meal-content">
                                                <IngredientListEditor
                                                    ingredients={
                                                        entry.ingredients
                                                    }
                                                    editing={false}
                                                    onChange={noChange}
                                                    savedIngredients={
                                                        NO_SAVED_INGREDIENTS
                                                    }
                                                    calorieScale={scale}
                                                />
                                                {entry.ingredients.length >
                                                    0 && (
                                                    <MealTotal
                                                        ingredients={
                                                            entry.ingredients
                                                        }
                                                    />
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                ) : (
                    <div className="saved-collection-empty journal-empty">
                        <p className="saved-collection-empty-title">
                            No meals for this day yet.
                        </p>
                    </div>
                )}
            </div>
            <div
                id="shared-foods-panel"
                role="tabpanel"
                aria-labelledby="shared-foods-tab"
                hidden={view !== 'foods'}
            >
                {foods.length ? (
                    <div className="meal-ingredients journal-food-ingredients">
                        <ul
                            className="ingredient-list"
                            aria-label="Foods for the day"
                        >
                            {foods.map((food, index) => (
                                <li key={`${food.name}-${index}`}>
                                    <IngredientSectionRow
                                        ingredient={food}
                                        calorieScale={calorieScale(foods)}
                                        showChevron
                                    />
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : (
                    <div className="saved-collection-empty journal-empty">
                        <p className="saved-collection-empty-title">
                            No foods for this day
                        </p>
                    </div>
                )}
            </div>
            <div
                id="shared-nutrients-panel"
                role="tabpanel"
                aria-labelledby="shared-nutrients-tab"
                hidden={view !== 'nutrients'}
            >
                {view === 'nutrients' && (
                    <div className="journal-nutrients-card">
                        <MealMicronutrients
                            ingredients={ingredients}
                            scope="day"
                        />
                    </div>
                )}
            </div>
        </section>
    );
}
