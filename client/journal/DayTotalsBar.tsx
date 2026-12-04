import { useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import {
    CancelButton,
    ConfirmButton,
} from '../components/ConfirmCancelButtons';
import type { HeaderEditActions } from '../navigation/PageHeader';
import { pageScroller } from '../utils/pageScroll';
import './DayTotalsBar.css';

const NUTRIENTS = [
    { key: 'carbohydrate', label: 'Carbs' },
    { key: 'protein', label: 'Protein' },
    { key: 'fat', label: 'Fat' },
    { key: 'fibre', label: 'Fibre' },
] as const;

/**
 * Phones: the day's totals in a compact sticky header, laid out as the
 * day's overview (kcal, then carbs, protein, fat and fibre, each label
 * over its grams), in a frosted capsule floating over a cream fade. It
 * drops in once the overview has scrolled away, as iOS 26 and Airbnb's
 * apps turn a page's big header into a slim floating bar. While a meal is edited it is the one header:
 * ✕ and ✓ fade in at its ends, in places always kept for them (the app
 * header's edit bar steps aside), and it follows every weight as it is
 * typed. It floats over the page, so nothing moves.
 */
export default function DayTotalsBar({
    totals,
    fibre,
    overviewRef,
    editActions,
}: {
    totals: {
        calories: number;
        carbohydrate: number;
        protein: number;
        fat: number;
    };
    /** Grams, when known. */
    fibre?: number;
    /** The day's overview: the bar shows once it is out of view. */
    overviewRef: RefObject<HTMLElement | null>;
    /** A meal is being edited: its ✕ / ✓, and the bar always shows. */
    editActions?: HeaderEditActions | null;
}) {
    const [scrolledPast, setScrolledPast] = useState(false);
    const barRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const scroller = pageScroller();
        let frame = 0;
        const check = () => {
            frame = 0;
            const overview = overviewRef.current;
            // Under the bar's own top: 0, or below a page's own header
            // (a shared day's).
            const top = barRef.current?.getBoundingClientRect().top ?? 0;
            setScrolledPast(
                Boolean(overview) &&
                    overview!.getBoundingClientRect().bottom < top + 24,
            );
        };
        const schedule = () => {
            frame ||= requestAnimationFrame(check);
        };
        check();
        scroller?.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        return () => {
            cancelAnimationFrame(frame);
            scroller?.removeEventListener('scroll', schedule);
            window.removeEventListener('resize', schedule);
        };
    }, [overviewRef]);
    const shown = scrolledPast || Boolean(editActions);
    /** Grams, rounded as shown (fibre to 0.1 g), or undefined when unknown. */
    const grams = (key: (typeof NUTRIENTS)[number]['key']) =>
        key === 'fibre'
            ? fibre === undefined
                ? undefined
                : Number(fibre.toFixed(1))
            : Math.round(totals[key]);

    return createPortal(
        <div
            ref={barRef}
            className="day-totals-bar"
            role="group"
            aria-label="Day totals"
            aria-hidden={!shown}
            data-shown={shown || undefined}
            data-editing={editActions ? '' : undefined}
            // Part of the edit: tapping it never saves on leave.
            data-part-of-edit={editActions ? '' : undefined}
        >
            {/* ✕ and ✓ have their places kept, so they fade in without
                moving the numbers. */}
            {editActions ? (
                <CancelButton
                    key="cancel-bar-edit"
                    disabled={editActions.saving}
                    label={editActions.cancelLabel}
                    title="Cancel changes"
                    onClick={editActions.onCancel}
                />
            ) : (
                <span className="day-totals-bar-action" aria-hidden="true" />
            )}
            <div className="day-totals-bar-nutrients">
                <span
                    className="day-totals-bar-nutrient day-totals-bar-calories"
                    aria-label={`${Math.round(totals.calories)} kcal`}
                >
                    <strong aria-hidden="true">
                        {Math.round(totals.calories).toLocaleString()}
                    </strong>
                    <small aria-hidden="true">kcal</small>
                </span>
                {NUTRIENTS.map(({ key, label }) => {
                    const value = grams(key);
                    return (
                        <span
                            key={key}
                            className="day-totals-bar-nutrient"
                            data-nutrient={key}
                            aria-label={`${label}: ${value ?? 'unknown'} grams`}
                        >
                            <small aria-hidden="true">{label}</small>
                            <strong aria-hidden="true">
                                {value?.toLocaleString() ?? '--'}
                                <span> g</span>
                            </strong>
                        </span>
                    );
                })}
            </div>
            {editActions ? (
                <ConfirmButton
                    key="save-bar-edit"
                    disabled={editActions.saving}
                    busy={editActions.saving}
                    label={
                        editActions.saving
                            ? editActions.savingLabel
                            : editActions.saveLabel
                    }
                    title="Save changes"
                    onClick={editActions.onSave}
                />
            ) : (
                <span className="day-totals-bar-action" aria-hidden="true" />
            )}
        </div>,
        document.body,
    );
}
