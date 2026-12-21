import { useEffect, useState } from 'react';
import type { JournalEntry } from '../shared/types/journal';
import LoadingSpinner from './components/LoadingSpinner';
import {
    addDays,
    dateOfDay,
    localDateValue,
    localDayBounds,
} from './journal/nutrition';
import {
    averageDay,
    averageDayIngredients,
    chartMax,
    dayIngredients,
    weekDays,
    weekStart,
    weekTotals,
    type DayTotals,
} from './journal/week';
import { getJournalEntriesBetween } from './services/journalService';
import { macroShares } from './utils/nutrition';
import ChevronIcon from './components/ChevronIcon';
import MealMicronutrients from './meal-generator/components/MealMicronutrients';
import PlusLock from './plus/PlusLock';
import { usePlus } from './plus/plus';
import './WeeklyReport.css';

const MACROS = [
    { key: 'carbohydrate', label: 'Carbs' },
    { key: 'protein', label: 'Protein' },
    { key: 'fat', label: 'Fat' },
] as const;

const kcal = (value: number) => Math.round(value).toLocaleString('en-AU');
const grams = (value: number) =>
    value >= 10 ? Math.round(value).toString() : value.toFixed(1);

/** "24 – 30 Nov 2026", or across months "28 Nov – 4 Dec 2026". */
function weekLabel(start: string) {
    const first = dateOfDay(start);
    const last = dateOfDay(addDays(start, 6));
    const sameMonth = first.getMonth() === last.getMonth();
    const from = first.toLocaleDateString('en-AU', {
        day: 'numeric',
        ...(sameMonth ? {} : { month: 'short' }),
    });
    const to = last.toLocaleDateString('en-AU', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
    return `${from} – ${to}`;
}

function dayName(day: string, weekday: 'short' | 'long' | 'narrow') {
    return dateOfDay(day).toLocaleDateString('en-AU', { weekday });
}

/**
 * Weekly Report (Profile › Weekly Report): a week of My Diary at a glance,
 * like Apple Health's charts. The daily average leads, one bar per day shows
 * its calories split into carbs, protein and fat (My Diary's colours), a
 * labelled line marks the average, and tapping a day shows that day instead.
 * Then the average macros. Weeks run Monday to Sunday; ‹ › move between them.
 */
export default function WeeklyReport({
    onOpenPlus,
}: {
    /** Opens Meal Maker Plus, for people without it. */
    onOpenPlus?: () => void;
}) {
    const { unlimited, known } = usePlus();
    const today = localDateValue();
    const [start, setStart] = useState(() => weekStart(today));
    const [data, setData] = useState<
        | { start: string; entries: JournalEntry[] }
        | { start: string; error: true }
    >();
    const [attempt, setAttempt] = useState(0);
    const [selected, setSelected] = useState<string>();

    useEffect(() => {
        let live = true;
        getJournalEntriesBetween(
            localDayBounds(start).start,
            localDayBounds(addDays(start, 7)).start,
        ).then(
            (entries) => live && setData({ start, entries }),
            () => live && setData({ start, error: true }),
        );
        return () => {
            live = false;
        };
    }, [start, attempt]);

    const current = data?.start === start ? data : undefined;
    const days = weekDays(start);
    const entries = current && 'entries' in current ? current.entries : [];
    const totals =
        current && 'entries' in current ? weekTotals(days, entries) : undefined;
    const average = totals && averageDay(totals);
    const shown = totals?.find((day) => day.day === selected);
    const isThisWeek = start === weekStart(today);

    function moveWeek(weeks: number) {
        setSelected(undefined);
        setStart((value) => addDays(value, weeks * 7));
    }

    return (
        <section
            className="weekly-report saved-collection"
            aria-labelledby="weekly-report-heading"
        >
            <header className="saved-collection-intro">
                <div className="saved-collection-title">
                    <h1 id="weekly-report-heading">Weekly Report</h1>
                </div>
            </header>

            {/* Weekly Report is part of Plus (free for everyone on
                donations): without it, the person's own report shows softly
                behind a short card about Plus. */}
            {known && !unlimited && <PlusLock onOpenPlus={onOpenPlus} />}
            <div
                className="weekly-report-body"
                inert={!unlimited}
                data-locked={known && !unlimited ? '' : undefined}
                // Blank until the membership loads on a new device.
                data-plus-pending={known || unlimited ? undefined : ''}
            >
                <div className="weekly-report-week">
                    <button
                        type="button"
                        aria-label="Previous week"
                        onClick={() => moveWeek(-1)}
                    >
                        <ChevronIcon direction="previous" />
                    </button>
                    <span aria-live="polite">
                        {isThisWeek ? 'This week' : weekLabel(start)}
                    </span>
                    <button
                        type="button"
                        aria-label="Next week"
                        disabled={isThisWeek}
                        onClick={() => moveWeek(1)}
                    >
                        <ChevronIcon direction="next" />
                    </button>
                </div>

                {!current && (
                    <div
                        className="weekly-report-status"
                        role="status"
                        aria-label="Loading the week"
                    >
                        <LoadingSpinner />
                    </div>
                )}
                {current && 'error' in current && (
                    <div className="weekly-report-status" role="alert">
                        <p>Could not load this week.</p>
                        <button
                            type="button"
                            className="weekly-report-retry"
                            onClick={() => {
                                setData(undefined);
                                setAttempt((count) => count + 1);
                            }}
                        >
                            Try again
                        </button>
                    </div>
                )}
                {totals && average && (
                    <div className="weekly-report-content" key={start}>
                        <div className="weekly-report-card">
                            <Summary day={shown} average={average} />
                            <Chart
                                totals={totals}
                                average={average.calories}
                                today={today}
                                selected={selected}
                                onSelect={(day) =>
                                    setSelected((value) =>
                                        value === day ? undefined : day,
                                    )
                                }
                            />
                            <ul
                                className="weekly-report-legend"
                                aria-hidden="true"
                            >
                                {MACROS.map(({ key, label }) => (
                                    <li key={key} data-macro={key}>
                                        {label}
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <Macros
                            title={
                                shown
                                    ? `${dayName(shown.day, 'long')}’s macros`
                                    : 'Average macros per day'
                            }
                            values={shown ?? average}
                            empty={shown ? !shown.logged : !average.loggedDays}
                        />
                        <div className="weekly-report-nutrients">
                            <MealMicronutrients
                                ingredients={
                                    shown
                                        ? dayIngredients(shown.day, entries)
                                        : averageDayIngredients(days, entries)
                                }
                                scope={shown ? 'day' : 'week'}
                            />
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}

function Summary({
    day,
    average,
}: {
    day?: DayTotals;
    average: ReturnType<typeof averageDay>;
}) {
    const empty = day ? !day.logged : !average.loggedDays;
    return (
        <div className="weekly-report-summary" aria-live="polite">
            <p className="weekly-report-eyebrow">
                {day
                    ? dateOfDay(day.day).toLocaleDateString('en-AU', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'short',
                      })
                    : 'Daily average'}
            </p>
            <p className="weekly-report-total">
                {/* As Apple Health: -- until something is logged. */}
                <strong>
                    {empty ? '--' : kcal((day ?? average).calories)}
                </strong>
                <span>kcal</span>
            </p>
            <p className="weekly-report-note">
                {day
                    ? day.logged
                        ? 'Tap the day again for the week'
                        : 'Nothing logged this day'
                    : average.loggedDays
                      ? `${average.loggedDays} of 7 days logged`
                      : 'Nothing logged this week yet'}
            </p>
        </div>
    );
}

function Chart({
    totals,
    average,
    today,
    selected,
    onSelect,
}: {
    totals: DayTotals[];
    average: number;
    today: string;
    selected?: string;
    onSelect: (day: string) => void;
}) {
    const max = chartMax([...totals.map((day) => day.calories), average]);
    const percent = (value: number) => `${(value / max) * 100}%`;
    return (
        <div
            className="weekly-report-chart"
            data-selecting={selected ? '' : undefined}
        >
            <div className="weekly-report-grid" aria-hidden="true">
                {[max, max / 2, 0].map((value) => (
                    <span key={value} style={{ bottom: percent(value) }}>
                        {kcal(value)}
                    </span>
                ))}
                {average > 0 && (
                    <span
                        className="weekly-report-average"
                        style={{ bottom: percent(average) }}
                    >
                        avg
                    </span>
                )}
            </div>
            <div className="weekly-report-bars">
                {totals.map((day) => {
                    const shares = macroShares(day);
                    const future = day.day > today;
                    return (
                        <button
                            key={day.day}
                            type="button"
                            className="weekly-report-day"
                            data-selected={
                                day.day === selected ? '' : undefined
                            }
                            data-today={day.day === today ? '' : undefined}
                            disabled={future}
                            aria-pressed={day.day === selected}
                            aria-label={`${dayName(day.day, 'long')}: ${
                                day.logged
                                    ? `${kcal(day.calories)} kcal, carbs ${grams(day.carbohydrate)} g, protein ${grams(day.protein)} g, fat ${grams(day.fat)} g`
                                    : 'nothing logged'
                            }`}
                            onClick={() => onSelect(day.day)}
                        >
                            <span className="weekly-report-column">
                                <span
                                    className="weekly-report-bar"
                                    style={{ height: percent(day.calories) }}
                                >
                                    {MACROS.map(({ key }) => (
                                        <span
                                            key={key}
                                            data-macro={key}
                                            style={{
                                                flexGrow: shares[key],
                                            }}
                                        />
                                    ))}
                                </span>
                            </span>
                            <span className="weekly-report-day-name">
                                {dayName(day.day, 'narrow')}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

function Macros({
    title,
    values,
    empty,
}: {
    title: string;
    values: Pick<DayTotals, 'carbohydrate' | 'protein' | 'fat' | 'fiber'>;
    empty: boolean;
}) {
    const shares = macroShares(values);
    return (
        <section className="weekly-report-macros" aria-label={title}>
            <h2>{title}</h2>
            <ul>
                {MACROS.map(({ key, label }) => (
                    <li key={key} data-macro={key}>
                        <span className="weekly-report-macro-name">
                            {label}
                        </span>
                        <span className="weekly-report-macro-value">
                            {empty ? '--' : `${grams(values[key])} g`}
                        </span>
                        <span className="weekly-report-macro-share">
                            {empty ? '' : `${Math.round(shares[key] * 100)}%`}
                        </span>
                        <span className="weekly-report-macro-track">
                            <span
                                style={{
                                    width: `${empty ? 0 : shares[key] * 100}%`,
                                }}
                            />
                        </span>
                    </li>
                ))}
                <li data-macro="fiber">
                    <span className="weekly-report-macro-name">Fibre</span>
                    <span className="weekly-report-macro-value">
                        {empty ? '--' : `${grams(values.fiber)} g`}
                    </span>
                </li>
            </ul>
        </section>
    );
}
