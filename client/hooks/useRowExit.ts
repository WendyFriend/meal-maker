import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
} from 'react';
import { reducedMotion } from '../utils/motion';
import { afterRender, rowEnter, rowFadeIn } from '../utils/rowMotion';

/** Matches the `collection-row-exit` animation in SavedCollection.css. */
export const ROW_EXIT_MS = 180;

/**
 * Collapses rows before they leave a list: measure each row, play the shared
 * `collection-row-exiting` animation, then run `remove` to drop them.
 */
export function useRowExit<T extends HTMLElement = HTMLElement>() {
    const rows = useRef(new Map<string, T>());
    const [exiting, setExiting] = useState<Record<string, number>>({});

    function rowRef(id: string) {
        return (node: T | null) => {
            if (node) rows.current.set(id, node);
            else rows.current.delete(id);
        };
    }

    async function exitRows(ids: string[], remove: () => void) {
        const heights: Record<string, number> = Object.fromEntries(
            ids.flatMap((id) => {
                const row = rows.current.get(id);
                return row ? [[id, row.getBoundingClientRect().height]] : [];
            }),
        );
        const animated = Object.keys(heights);
        if (animated.length && !reducedMotion()) {
            setExiting((current) => ({ ...current, ...heights }));
            await new Promise<void>((resolve) =>
                window.setTimeout(resolve, ROW_EXIT_MS),
            );
        }
        remove();
        setExiting((current) => {
            const next = { ...current };
            animated.forEach((id) => delete next[id]);
            return next;
        });
    }

    /** Opens rows up once they are shown (new ones, or back by Undo). */
    function enterRows(ids: string[]) {
        afterRender(() =>
            ids.forEach((id) => {
                const row = rows.current.get(id);
                // The list's own item, so swipe wrappers open up whole.
                rowEnter(
                    row?.closest<HTMLElement>('.saved-collection-list > *') ??
                        row,
                );
            }),
        );
    }

    function exitClass(id: string | undefined) {
        return id && exiting[id] !== undefined ? ' collection-row-exiting' : '';
    }

    function exitStyle(id: string | undefined) {
        return id && exiting[id] !== undefined
            ? ({ '--exit-height': `${exiting[id]}px` } as CSSProperties)
            : undefined;
    }

    return { rowRef, exitRows, enterRows, exitClass, exitStyle };
}

/**
 * Calls `onArrive` with ids that join a list after it first had items: a
 * recipe made or duplicated, a food added. Ids that arrive while the page
 * is not shown (`active` false, e.g. while Create Recipe is open) wait
 * until it is. The first load, and lists that change wholesale (more than
 * a few at once), are left alone.
 */
export function useArrivals(
    ids: readonly string[],
    onArrive: (ids: string[]) => void,
    active = true,
) {
    const seen = useRef<ReadonlySet<string> | null>(null);
    const waiting = useRef<string[]>([]);
    const onArriveRef = useRef(onArrive);
    useEffect(() => {
        onArriveRef.current = onArrive;
    });
    const key = ids.join('\n');
    useEffect(() => {
        const current = key ? key.split('\n') : [];
        const previous = seen.current;
        seen.current = new Set(current);
        if (!previous?.size) return;
        const added = current.filter((id) => !previous.has(id));
        if (added.length > 0 && added.length <= 5)
            waiting.current = [...waiting.current, ...added];
        if (!active || !waiting.current.length) return;
        const arrived = waiting.current.filter((id) => seen.current?.has(id));
        waiting.current = [];
        if (arrived.length) onArriveRef.current(arrived);
    }, [key, active]);
}

/**
 * In an ingredient editor, a food just added (the list grew by one at its
 * end) fades in. It only fades: its weight field takes focus as it
 * arrives, and a focused field must never move.
 */
export function useAddedRowFade(
    list: { current: HTMLElement | null },
    count: number,
    enabled: boolean,
) {
    const previous = useRef(count);
    useLayoutEffect(() => {
        const grew = count === previous.current + 1;
        previous.current = count;
        if (enabled && grew)
            rowFadeIn(list.current?.lastElementChild as HTMLElement | null);
    }, [list, count, enabled]);
}
