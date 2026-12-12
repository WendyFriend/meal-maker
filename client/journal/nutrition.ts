/** A local day ("2026-11-27") for a moment, today by default. */
export function localDateValue(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** The local midnight starting a day ("2026-11-27"). */
export function dateOfDay(day: string) {
    const [year, month, date] = day.split('-').map(Number);
    return new Date(year, month - 1, date);
}

/** The day `days` later (or earlier, when negative). */
export function addDays(day: string, days: number) {
    const date = dateOfDay(day);
    date.setDate(date.getDate() + days);
    return localDateValue(date);
}

/** As My Diary shows a day: "27 Nov 2026". */
export function displayDay(day: string) {
    return dateOfDay(day).toLocaleDateString('en-AU', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

/** A day as a menu or toast names it: "Today", "Tomorrow", "Yesterday",
 *  else "Wed, 16 Dec". */
export function relativeDay(day: string, today = localDateValue()) {
    if (day === today) return 'Today';
    if (day === addDays(today, 1)) return 'Tomorrow';
    if (day === addDays(today, -1)) return 'Yesterday';
    return dateOfDay(day).toLocaleDateString('en-AU', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    });
}

export function localDayBounds(day: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day))
        throw new Error('Choose a valid date.');
    const start = dateOfDay(day);
    if (localDateValue(start) !== day) throw new Error('Choose a valid date.');
    return {
        start: start.toISOString(),
        end: dateOfDay(addDays(day, 1)).toISOString(),
    };
}
