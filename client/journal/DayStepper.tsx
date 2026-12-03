import CalendarIcon from '../components/CalendarIcon';
import ChevronIcon from '../components/ChevronIcon';
import { addDays, displayDay, localDateValue } from './nutrition';

/**
 * Phones' and tablets' day picker: ‹ the day (opening the calendar) ›.
 * Wide screens use `WeekStrip`.
 */
export default function DayStepper({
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
    return (
        <div className="journal-date-row">
            <button
                type="button"
                aria-label="Previous day"
                disabled={disabled}
                onClick={() => onSelect(addDays(day, -1))}
            >
                <ChevronIcon direction="previous" />
            </button>
            <button
                type="button"
                className="journal-date"
                aria-label="Choose diary date"
                aria-haspopup="dialog"
                aria-expanded={calendarOpen}
                disabled={disabled}
                onClick={onOpenCalendar}
            >
                <CalendarIcon />
                <span>
                    {day === localDateValue()
                        ? `Today, ${displayDay(day).replace(/ \d{4}$/, '')}`
                        : displayDay(day)}
                </span>
            </button>
            <button
                type="button"
                aria-label="Next day"
                disabled={disabled}
                onClick={() => onSelect(addDays(day, 1))}
            >
                <ChevronIcon direction="next" />
            </button>
        </div>
    );
}
