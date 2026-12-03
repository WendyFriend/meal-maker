import CalendarIcon from '../components/CalendarIcon';
import ChevronIcon from '../components/ChevronIcon';
import { addDays, dateOfDay, displayDay, localDateValue } from './nutrition';
import { weekDays, weekStart } from './week';
import './WeekStrip.css';

/**
 * Wide screens' day picker, as Airbnb's calendar: the week holding the
 * day, Monday first, the chosen day a filled circle and today in coral,
 * with ‹ › for the week before and after (same weekday) and the calendar
 * for any other day.
 */
export default function WeekStrip({
    day,
    disabled,
    calendarOpen,
    onSelect,
    onOpenCalendar,
}: {
    day: string;
    disabled: boolean;
    calendarOpen: boolean;
    onSelect: (day: string) => void;
    onOpenCalendar: () => void;
}) {
    const today = localDateValue();
    const days = weekDays(weekStart(day));
    const month = dateOfDay(day).toLocaleDateString('en-AU', {
        month: 'long',
        year: 'numeric',
    });
    return (
        <div className="journal-week">
            <div className="journal-week-heading">
                <button
                    type="button"
                    className="journal-week-month"
                    aria-label="Choose diary date"
                    aria-haspopup="dialog"
                    aria-expanded={calendarOpen}
                    title="Choose a date"
                    disabled={disabled}
                    onClick={onOpenCalendar}
                >
                    <CalendarIcon />
                    {month}
                </button>
                {day !== today && (
                    <button
                        type="button"
                        className="journal-week-today"
                        disabled={disabled}
                        onClick={() => onSelect(today)}
                    >
                        Today
                    </button>
                )}
            </div>
            <div className="journal-week-days">
                <button
                    type="button"
                    className="journal-week-step"
                    aria-label="Previous week"
                    title="Previous week"
                    disabled={disabled}
                    onClick={() => onSelect(addDays(day, -7))}
                >
                    <ChevronIcon direction="previous" />
                </button>
                {days.map((value) => {
                    const date = dateOfDay(value);
                    return (
                        <button
                            key={value}
                            type="button"
                            className="journal-week-day"
                            aria-label={displayDay(value)}
                            aria-pressed={value === day}
                            aria-current={value === today ? 'date' : undefined}
                            disabled={disabled}
                            onClick={() => onSelect(value)}
                        >
                            <small>
                                {date.toLocaleDateString('en-AU', {
                                    weekday: 'short',
                                })}
                            </small>
                            <span>{date.getDate()}</span>
                        </button>
                    );
                })}
                <button
                    type="button"
                    className="journal-week-step"
                    aria-label="Next week"
                    title="Next week"
                    disabled={disabled}
                    onClick={() => onSelect(addDays(day, 7))}
                >
                    <ChevronIcon direction="next" />
                </button>
            </div>
        </div>
    );
}
