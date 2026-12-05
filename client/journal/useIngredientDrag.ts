import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { reducedMotion } from '../utils/motion';
import { pageScroller } from '../utils/pageScroll';

/** The drop zone that makes a new meal from the dragged food. */
export const NEW_MEAL_DROP = 'new-meal';

/** Pixels a mouse moves before a press becomes a drag (a click otherwise). */
const DRAG_THRESHOLD = 6;
/** How close to the scroller's top or bottom edge the page starts scrolling. */
const EDGE = 56;
const MAX_SCROLL_SPEED = 14;

export type IngredientDragSource = { mealId: string; index: number };

/**
 * What letting go would do: move it to another meal (`over`), put it at a
 * new place in its own meal, or remove it (dragged off the meals).
 */
export type IngredientDragMode = 'move' | 'reorder' | 'remove' | null;

/** How far outside the meal list a food must go to be removed. */
const AWAY_MARGIN = 24;

/** The food rows of the dragged food's meal, measured as the drag starts. */
type OwnRows = {
    list: HTMLElement;
    rows: HTMLElement[];
    /** Tops and heights relative to the list, unaffected by scrolling. */
    tops: number[];
    heights: number[];
};

type Press = IngredientDragSource & {
    row: HTMLElement;
    x: number;
    y: number;
    offsetX: number;
    offsetY: number;
};

/**
 * Drags one food from an open meal to another meal with a mouse, as files
 * between folders: a press on a food (`[data-ingredient-drag]` inside a meal
 * with `data-reorder-id`) that moves a few pixels lifts a copy of it that
 * follows the pointer, meals under it (`data-drop-meal`) become the target,
 * and letting go drops it there; Alt (Option) copies instead, as Finder.
 * Within its own meal it reorders: the other foods slide aside to show
 * where it will land. Dragged off the meal list it is removed (the ghost
 * says so first). Esc puts it back. Near the top or bottom of the
 * page it scrolls. The pointer moves the ghost straight in the DOM, so a
 * drag only re-renders when the target changes. Touch keeps its long
 * press, which lifts the whole meal.
 */
export function useIngredientDrag({
    listRef,
    enabled,
    canDrop,
    onDrop,
    onReorder,
    onRemove,
}: {
    listRef: RefObject<HTMLElement | null>;
    enabled: boolean;
    canDrop: (target: string, source: IngredientDragSource) => boolean;
    onDrop: (
        source: IngredientDragSource,
        target: string,
        copy: boolean,
    ) => void;
    /** Puts the food at index `to` of its own meal. */
    onReorder: (source: IngredientDragSource, to: number) => void;
    /** Removes the food (dragged away from the meals). */
    onRemove: (source: IngredientDragSource) => void;
}) {
    const [dragging, setDragging] = useState<IngredientDragSource | null>(null);
    const [over, setOver] = useState<string | null>(null);
    const [copying, setCopying] = useState(false);
    const [mode, setMode] = useState<IngredientDragMode>(null);
    const ghostRef = useRef<HTMLDivElement>(null);
    const pointer = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0 });
    const latest = useRef({ canDrop, onDrop, onReorder, onRemove });
    useLayoutEffect(() => {
        latest.current = { canDrop, onDrop, onReorder, onRemove };
    });

    // The ghost mounts after the drag starts: put it under the pointer.
    useLayoutEffect(() => {
        if (dragging) placeGhost(ghostRef.current, pointer.current);
    }, [dragging]);

    useEffect(() => {
        const list = listRef.current;
        if (!enabled || !list) return;
        let press: Press | null = null;
        let started = false;
        let overId: string | null = null;
        let copy = false;
        let frame = 0;
        let own: OwnRows | null = null;
        let currentMode: IngredientDragMode = null;
        let reorderTo: number | null = null;

        function measureOwn(row: HTMLElement): OwnRows | null {
            const list = row.parentElement;
            if (!list) return null;
            const rows = [
                ...list.querySelectorAll<HTMLElement>(
                    ':scope > [data-ingredient-drag]',
                ),
            ];
            const top = list.getBoundingClientRect().top;
            return {
                list,
                rows,
                tops: rows.map(
                    (item) => item.getBoundingClientRect().top - top,
                ),
                heights: rows.map(
                    (item) => item.getBoundingClientRect().height,
                ),
            };
        }
        /** The room each row takes, gap included. */
        function slot(rows: OwnRows, index: number) {
            const { tops, heights } = rows;
            if (index < tops.length - 1) return tops[index + 1] - tops[index];
            const gap = tops.length > 1 ? tops[1] - tops[0] - heights[0] : 0;
            return heights[index] + gap;
        }
        /** Where the food would land among its own meal's foods. */
        function reorderIndexAt(y: number) {
            if (!own || !press) return press?.index ?? 0;
            const top = own.list.getBoundingClientRect().top;
            let index = 0;
            own.tops.forEach((rowTop, at) => {
                if (at === press!.index) return;
                if (y - top > rowTop + own!.heights[at] / 2) index += 1;
            });
            return index;
        }
        /** Slides the other foods aside to show where it will land. */
        function showReorder(to: number | null) {
            if (!own || !press || to === reorderTo) return;
            reorderTo = to;
            const from = press.index;
            const moving = slot(own, from);
            own.rows.forEach((row, at) => {
                let shift = 0;
                if (to !== null) {
                    if (at === from) {
                        for (let i = from + 1; i <= to; i++)
                            shift += slot(own!, i);
                        for (let i = to; i < from; i++) shift -= slot(own!, i);
                    } else if (at > from && at <= to) shift = -moving;
                    else if (at < from && at >= to) shift = moving;
                }
                row.style.transition =
                    'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)';
                row.style.transform = shift ? `translateY(${shift}px)` : '';
            });
        }
        function clearReorder() {
            own?.rows.forEach((row) => {
                row.style.transition = 'none';
                row.style.transform = '';
            });
            requestAnimationFrame(() =>
                own?.rows.forEach((row) => (row.style.transition = '')),
            );
            reorderTo = null;
        }
        function setModeTo(next: IngredientDragMode) {
            if (next === currentMode) return;
            currentMode = next;
            if (next === 'remove')
                document.body.dataset.ingredientRemoving = '';
            else delete document.body.dataset.ingredientRemoving;
            setMode(next);
        }

        function targetAt(x: number, y: number) {
            const id =
                document
                    .elementFromPoint(x, y)
                    ?.closest<HTMLElement>('[data-drop-meal]')?.dataset
                    .dropMeal ?? null;
            return id && press && latest.current.canDrop(id, press) ? id : null;
        }
        function updateTarget() {
            const { x, y } = pointer.current;
            const id = targetAt(x, y);
            if (id !== overId) {
                overId = id;
                setOver(id);
            }
            if (id) {
                showReorder(null);
                setModeTo('move');
                return;
            }
            const ownMeal =
                press?.row.closest<HTMLElement>('[data-reorder-id]');
            const inOwn = ownMeal && contains(ownMeal, x, y, 0);
            if (inOwn) {
                showReorder(reorderIndexAt(y));
                setModeTo('reorder');
                return;
            }
            showReorder(null);
            setModeTo(contains(list!, x, y, AWAY_MARGIN) ? null : 'remove');
        }
        // Scrolls while the pointer rests near an edge, then finds what is
        // under it now.
        function tick() {
            frame = 0;
            if (!started) return;
            const scroller = pageScroller();
            if (scroller) {
                const { top, bottom } = scroller.getBoundingClientRect();
                const { y } = pointer.current;
                const speed =
                    y < top + EDGE
                        ? -Math.ceil(
                              ((top + EDGE - y) / EDGE) * MAX_SCROLL_SPEED,
                          )
                        : y > bottom - EDGE
                          ? Math.ceil(
                                ((y - bottom + EDGE) / EDGE) * MAX_SCROLL_SPEED,
                            )
                          : 0;
                if (speed) {
                    scroller.scrollTop += speed;
                    frame = requestAnimationFrame(tick);
                }
            }
            placeGhost(ghostRef.current, pointer.current);
            updateTarget();
        }
        function setCopy(next: boolean) {
            if (next === copy) return;
            copy = next;
            setCopying(next);
        }

        function onPointerDown(event: PointerEvent) {
            if (event.pointerType !== 'mouse' || event.button !== 0) return;
            const target = event.target as Element;
            const row = target.closest<HTMLElement>('[data-ingredient-drag]');
            const meal = row?.closest<HTMLElement>('[data-reorder-id]');
            if (!row || !meal || !list!.contains(row)) return;
            const bounds = row.getBoundingClientRect();
            press = {
                mealId: meal.dataset.reorderId!,
                index: Number(row.dataset.ingredientDrag),
                row,
                x: event.clientX,
                y: event.clientY,
                offsetX: Math.min(event.clientX - bounds.left, 48),
                offsetY: Math.min(event.clientY - bounds.top, 28),
            };
            window.addEventListener('pointermove', onPointerMove);
            window.addEventListener('pointerup', onPointerUp);
            window.addEventListener('pointercancel', finish);
            window.addEventListener('keydown', onKeyDown);
        }

        function onPointerMove(event: PointerEvent) {
            if (!press) return;
            pointer.current = {
                x: event.clientX,
                y: event.clientY,
                offsetX: press.offsetX,
                offsetY: press.offsetY,
            };
            if (!started) {
                if (
                    Math.hypot(
                        event.clientX - press.x,
                        event.clientY - press.y,
                    ) < DRAG_THRESHOLD
                )
                    return;
                started = true;
                own = measureOwn(press.row);
                window.getSelection()?.removeAllRanges();
                press.row.dataset.dragSource = '';
                document.body.dataset.ingredientDragging = '';
                setDragging({ mealId: press.mealId, index: press.index });
            }
            event.preventDefault();
            setCopy(event.altKey);
            frame ||= requestAnimationFrame(tick);
        }

        function onPointerUp(event: PointerEvent) {
            const source = press;
            const target = overId;
            const wasDragging = started;
            const landing = currentMode;
            const to = reorderTo;
            // Reordered: the new order is shown before the slid rows are
            // put back, so nothing jumps.
            if (
                wasDragging &&
                source &&
                landing === 'reorder' &&
                to !== null &&
                to !== source.index
            )
                flushSync(() =>
                    latest.current.onReorder(
                        { mealId: source.mealId, index: source.index },
                        to,
                    ),
                );
            if (wasDragging && landing === 'remove')
                poofGhost(ghostRef.current);
            finish();
            if (!wasDragging || !source) return;
            // The click that ends a drag opens nothing.
            const swallow = (click: MouseEvent) => {
                click.stopPropagation();
                click.preventDefault();
            };
            window.addEventListener('click', swallow, {
                capture: true,
                once: true,
            });
            setTimeout(
                () =>
                    window.removeEventListener('click', swallow, {
                        capture: true,
                    }),
                0,
            );
            // `canDrop` already turned down the food's own meal.
            if (target)
                latest.current.onDrop(
                    { mealId: source.mealId, index: source.index },
                    target,
                    event.altKey,
                );
            else if (landing === 'remove')
                latest.current.onRemove({
                    mealId: source.mealId,
                    index: source.index,
                });
        }

        function onKeyDown(event: KeyboardEvent) {
            if (event.key === 'Alt') setCopy(true);
            if (event.key === 'Escape' && started) {
                event.preventDefault();
                finish();
            }
        }
        function onKeyUp(event: KeyboardEvent) {
            if (event.key === 'Alt') setCopy(false);
        }

        function finish() {
            cancelAnimationFrame(frame);
            frame = 0;
            if (press) delete press.row.dataset.dragSource;
            clearReorder();
            own = null;
            press = null;
            if (started) {
                setModeTo(null);
                started = false;
                delete document.body.dataset.ingredientDragging;
                overId = null;
                setOver(null);
                setCopy(false);
                setDragging(null);
            }
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointercancel', finish);
            window.removeEventListener('keydown', onKeyDown);
        }

        list.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('keyup', onKeyUp);
        return () => {
            list.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('keyup', onKeyUp);
            finish();
        };
    }, [enabled, listRef]);

    return { dragging, over, copying, mode, ghostRef };
}

/**
 * A removed food goes in a puff where it was let go, as an icon dragged
 * off the Dock: a copy of the ghost (which unmounts with the drag) grows,
 * blurs and fades, then is dropped.
 */
function poofGhost(ghost: HTMLElement | null) {
    if (!ghost || reducedMotion()) return;
    const copy = ghost.cloneNode(true) as HTMLElement;
    copy.firstElementChild?.classList.add('journal-ingredient-ghost-poof');
    document.body.append(copy);
    const drop = () => copy.remove();
    copy.addEventListener('animationend', drop, { once: true });
    window.setTimeout(drop, 400);
}

function placeGhost(
    ghost: HTMLElement | null,
    {
        x,
        y,
        offsetX,
        offsetY,
    }: { x: number; y: number; offsetX: number; offsetY: number },
) {
    if (ghost)
        ghost.style.transform = `translate(${x - offsetX}px, ${y - offsetY}px)`;
}

/** Whether (x, y) is within `element`, grown by `margin` on every side. */
function contains(element: Element, x: number, y: number, margin: number) {
    const box = element.getBoundingClientRect();
    return (
        x >= box.left - margin &&
        x <= box.right + margin &&
        y >= box.top - margin &&
        y <= box.bottom + margin
    );
}
