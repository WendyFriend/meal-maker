import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type RefObject,
} from 'react';
import { pageScroller } from '../utils/pageScroll';

/** The drop zone that makes a new meal from the dragged food. */
export const NEW_MEAL_DROP = 'new-meal';

/** Pixels a mouse moves before a press becomes a drag (a click otherwise). */
const DRAG_THRESHOLD = 6;
/** How close to the scroller's top or bottom edge the page starts scrolling. */
const EDGE = 56;
const MAX_SCROLL_SPEED = 14;

export type IngredientDragSource = { mealId: string; index: number };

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
 * Esc or letting go elsewhere puts it back. Near the top or bottom of the
 * page it scrolls. The pointer moves the ghost straight in the DOM, so a
 * drag only re-renders when the target changes. Touch keeps its long
 * press, which lifts the whole meal.
 */
export function useIngredientDrag({
    listRef,
    enabled,
    canDrop,
    onDrop,
}: {
    listRef: RefObject<HTMLElement | null>;
    enabled: boolean;
    canDrop: (target: string, source: IngredientDragSource) => boolean;
    onDrop: (
        source: IngredientDragSource,
        target: string,
        copy: boolean,
    ) => void;
}) {
    const [dragging, setDragging] = useState<IngredientDragSource | null>(null);
    const [over, setOver] = useState<string | null>(null);
    const [copying, setCopying] = useState(false);
    const ghostRef = useRef<HTMLDivElement>(null);
    const pointer = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0 });
    const latest = useRef({ canDrop, onDrop });
    useLayoutEffect(() => {
        latest.current = { canDrop, onDrop };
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

        function targetAt(x: number, y: number) {
            const id =
                document
                    .elementFromPoint(x, y)
                    ?.closest<HTMLElement>('[data-drop-meal]')?.dataset
                    .dropMeal ?? null;
            return id && press && latest.current.canDrop(id, press) ? id : null;
        }
        function updateTarget() {
            const id = targetAt(pointer.current.x, pointer.current.y);
            if (id === overId) return;
            overId = id;
            setOver(id);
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
            press = null;
            if (started) {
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

    return { dragging, over, copying, ghostRef };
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
