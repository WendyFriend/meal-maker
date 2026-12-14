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
import IngredientThumbnail from './IngredientThumbnail';
import NutrientIcon from './NutrientIcon';
import './NutrientFoodsSheet.css';

/** "1,184", "8.82", "0.85": whole from 100 up, else three figures. */
const amountText = (amount: number) =>
    (amount >= 100
        ? Math.round(amount)
        : Number(amount.toPrecision(3))
    ).toLocaleString();

/**
 * Foods rich in a nutrient, as a nutrition app answers "my calcium is
 * low, what can I eat?": the day's amount against the daily target, then
 * the richest everyday foods per serving (named, with its grams), plant-
 * based and animal-based, each with a bar of the Daily Value a serving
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

    const group = (
        title: string,
        list: NutrientFood[],
        note: string | undefined,
    ) => (
        <section className="nutrient-foods-group" aria-label={`${title} foods`}>
            <h3>{title}</h3>
            {list.length > 0 && (
                <ul>
                    {list.map((food) => {
                        const served = perServing(food);
                        const share = (served / dailyValue) * 100;
                        return (
                            <li key={food.fdcId}>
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
                                    <span
                                        className="nutrient-food-bar"
                                        aria-hidden="true"
                                    >
                                        <span
                                            style={{
                                                width: `${Math.min(100, share)}%`,
                                            }}
                                        />
                                    </span>
                                </span>
                                <span className="nutrient-food-amount">
                                    <strong>
                                        {amountText(served)} {unit}
                                    </strong>
                                    <small>
                                        {dailyValueText(share)}
                                    </small>
                                    <small className="nutrient-food-per-100g">
                                        {amountText(food.per100g)} {unit} per
                                        100 g
                                    </small>
                                </span>
                            </li>
                        );
                    })}
                </ul>
            )}
            {note && <p className="nutrient-foods-note">{note}</p>}
        </section>
    );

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
                {group('Plant-based', foods.plant, foods.plantNote)}
                {group('Animal-based', foods.animal, foods.animalNote)}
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
