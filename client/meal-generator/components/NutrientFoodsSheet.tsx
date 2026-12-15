import { useRef, useState } from 'react';
import SlidingSheet from '../../components/SlidingSheet';
import {
    NUTRIENT_FOODS,
    NUTRIENT_FOODS_SOURCE,
    nutrientFacts,
    perServing,
    type NutrientFood,
    type NutrientId,
} from '../../utils/nutrientFoods';
import { dailyValueText } from '../../utils/nutrition';
import { useDailyTargets } from '../../hooks/useDailyTargets';
import { afterRender, rowEnter, rowExit } from '../../utils/rowMotion';
import IngredientThumbnail from './IngredientThumbnail';
import NutrientIcon from './NutrientIcon';
import './NutrientFoodsSheet.css';

/** "1,184", "8.82", "0.85": whole from 100 up, else three figures. */
const amountText = (amount: number) =>
    (amount >= 100
        ? Math.round(amount)
        : Number(amount.toPrecision(3))
    ).toLocaleString();

/** Foods a group shows before "Show more". */
export const FOODS_SHOWN = 5;

/**
 * One group's foods, richest per serving first: the first few, then the
 * rest behind "Show N more" (opening up in place, as rows do), for when
 * the everyday favourites are not to hand.
 */
function FoodGroup({
    title,
    foods,
    note,
    unit,
    dailyValue,
}: {
    title: string;
    foods: NutrientFood[];
    note: string | undefined;
    unit: string;
    dailyValue: number;
}) {
    const [expanded, setExpanded] = useState(false);
    const list = useRef<HTMLUListElement>(null);
    const more = foods.length - FOODS_SHOWN;
    const extraRows = () =>
        Array.from(list.current?.children ?? []).slice(
            FOODS_SHOWN,
        ) as HTMLElement[];

    const toggle = () => {
        if (!expanded) {
            setExpanded(true);
            afterRender(() => extraRows().forEach((row) => rowEnter(row)));
            return;
        }
        const collapse = () => setExpanded(false);
        extraRows().forEach((row) => rowExit(row, collapse));
    };

    return (
        <section className="nutrient-foods-group" aria-label={`${title} foods`}>
            <h3>{title}</h3>
            {foods.length > 0 && (
                <ul ref={list}>
                    {(expanded ? foods : foods.slice(0, FOODS_SHOWN)).map(
                        (food) => (
                            <FoodRow
                                key={food.fdcId}
                                food={food}
                                unit={unit}
                                dailyValue={dailyValue}
                            />
                        ),
                    )}
                </ul>
            )}
            {more > 0 && (
                <button
                    type="button"
                    className="nutrient-foods-more"
                    aria-expanded={expanded}
                    onClick={toggle}
                >
                    {expanded ? 'Show less' : `Show ${more} more`}
                </button>
            )}
            {note && <p className="nutrient-foods-note">{note}</p>}
        </section>
    );
}

function FoodRow({
    food,
    unit,
    dailyValue,
}: {
    food: NutrientFood;
    unit: string;
    dailyValue: number;
}) {
    const served = perServing(food);
    const share = (served / dailyValue) * 100;
    return (
        <li>
            <IngredientThumbnail
                name={food.name}
                fdcId={food.fdcId}
                size={64}
            />
            <span className="nutrient-food-name">
                {food.name}
                <small>
                    {food.serving} · {food.grams} g
                </small>
                <span className="nutrient-food-bar" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, share)}%` }} />
                </span>
            </span>
            <span className="nutrient-food-amount">
                <strong>
                    {amountText(served)} {unit}
                </strong>
                <small>{dailyValueText(share)}</small>
                <small className="nutrient-food-per-100g">
                    {amountText(food.per100g)} {unit} per 100 g
                </small>
            </span>
        </li>
    );
}

/**
 * Foods rich in a nutrient, as a nutrition app answers "my calcium is
 * low, what can I eat?": the day's amount against the daily target, then
 * the richest everyday foods per serving (named, with its grams), plant-
 * based and animal-based (five each, more on request), each with a bar of the Daily Value a serving
 * gives, and per 100 g quietly under it for comparing.
 */
export default function NutrientFoodsSheet({
    id,
    amount,
    scopeLabel,
    onClose,
}: {
    id: NutrientId;
    /** The day's amount; undefined when unknown. */
    amount: number | undefined;
    /** What `amount` covers: "This day". */
    scopeLabel: string;
    onClose: () => void;
}) {
    const { label, name, unit, benefit, source } = nutrientFacts(id);
    const { targets } = useDailyTargets();
    const dailyValue = targets[id];
    const foods = NUTRIENT_FOODS[id];
    const percentage =
        amount === undefined ? undefined : (amount / dailyValue) * 100;

    return (
        <SlidingSheet
            className="nutrient-foods-sheet"
            label={`Foods rich in ${name}`}
            onClose={onClose}
            header={
                <div className="nutrient-foods-title" data-nutrient={id}>
                    <NutrientIcon id={id} className="nutrient-foods-icon" />
                    <h2>{label}</h2>
                </div>
            }
        >
            <div className="nutrient-foods" data-nutrient={id}>
                <p className="nutrient-foods-benefit">{benefit}</p>
                <div className="nutrient-foods-today">
                    <p>
                        <span>{scopeLabel}</span>
                        <strong>
                            {amount === undefined
                                ? 'N/A'
                                : `${amountText(amount)} ${unit}`}
                        </strong>
                        <span className="nutrient-foods-target">
                            of {dailyValue.toLocaleString()} {unit}
                        </span>
                    </p>
                    {percentage !== undefined && (
                        <div className="nutrient-foods-today-bar">
                            <progress
                                max={100}
                                value={Math.min(100, percentage)}
                                aria-label={`${label} daily target ${scopeLabel.toLowerCase()}`}
                                aria-valuetext={`${dailyValueText(percentage)} of your daily target`}
                            />
                            <span aria-hidden="true">
                                {dailyValueText(percentage)}
                            </span>
                        </div>
                    )}
                </div>
                <div className="nutrient-foods-heading">
                    <h3>Foods rich in {name}</h3>
                    <span>per serving</span>
                </div>
                <FoodGroup
                    title="Plant-based"
                    foods={foods.plant}
                    note={foods.plantNote}
                    unit={unit}
                    dailyValue={dailyValue}
                />
                <FoodGroup
                    title="Animal-based"
                    foods={foods.animal}
                    note={foods.animalNote}
                    unit={unit}
                    dailyValue={dailyValue}
                />
                <p className="nutrient-foods-source">
                    Amounts from{' '}
                    <a
                        href={NUTRIENT_FOODS_SOURCE}
                        target="_blank"
                        rel="noreferrer"
                    >
                        USDA FoodData Central
                    </a>
                    .
                    {source && (
                        <>
                            {' '}
                            <a href={source} target="_blank" rel="noreferrer">
                                About {name} ↗
                            </a>
                        </>
                    )}
                </p>
            </div>
        </SlidingSheet>
    );
}
