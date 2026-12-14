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
import { LONG_PRESS_MS, SYSTEM_HOLD_MS } from '../hooks/useLongPressReorder';

/** The drop zone that makes a new meal from the dragged food. */
export const NEW_MEAL_DROP = 'new-meal';

/** Marks the bin a finger drags a food to, to remove it (`FoodRemoveZone`). */
export const FOOD_REMOVE_ZONE = 'data-food-remove-zone';
/** How small a finger's card shrinks over the bin (`MyJournal.css`). */
const BIN_SCALE = 0.3;
/** How far inside the lifted card's edge a finger holds it, at least. */
const FINGER_INSET = 24;
/** How near the bin a finger counts as over it, around it and anywhere
 *  below it (as Instagram's bin catches a sticker dragged towards it), so
 *  it is reached without a long drag; New meal is kept clear of that
 *  (`MyJournal.css`) and the page scrolls only above it. */
const BIN_MARGIN = 36;

/** Pixels a mouse moves before a press becomes a drag (a click otherwise). */
const DRAG_THRESHOLD = 6;
/** How far a finger may stray during a hold (further, and it scrolls), and
 *  after lifting still counts as a hold that opens the menu. */
const HOLD_TOLERANCE = 10;
/** How close to the scroller's top or bottom edge the page starts scrolling. */
const EDGE = 56;
const MAX_SCROLL_SPEED = 14;

export type IngredientDragSource = { mealId: string; index: number };

/**
 * What letting go would do: move it to another meal (`over`), put it at a
 * new place in its own meal, or remove it (a mouse dragging it off the
 * meals, a finger onto the bin).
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
    /** A finger (or pen): it lifts after a hold, as iOS lists. */
    touch: boolean;
    x: number;
    y: number;
    offsetX: number;
    offsetY: number;
    /** When it was pressed (`performance.now()`). */
    at: number;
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
 * drag only re-renders when the target changes.
 *
 * A finger holds first, as iOS context menus with drag: a long press lifts
 * the food (`data-pressing` shows the hold building up), moving carries it
 * as a mouse does, and to remove it a bin rises at the bottom of the
 * screen (`FoodRemoveZone`): let go over it (`BIN_MARGIN` around it), the
 * food goes in a puff, as a mouse dragging it off the meals; and
 * the hold itself calls `onHold` with where it was held, to open the
 * food's menu while the finger is still down (as iOS context menus and
 * Android's home screen): letting go keeps it open, moving on calls
 * `onHoldMove` to close it, and the food is carried. Elements marked `data-no-food-drag` never start one.
 */
export function useIngredientDrag({
    listRef,
    enabled,
    canDrop,
    onDrop,
    onReorder,
    onRemove,
    onHold,
    onHoldMove,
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
    /** A finger has held the food long enough: open its menu. */
    onHold?: (
        source: IngredientDragSource,
        point: { x: number; y: number },
    ) => void;
    /** The finger moved on after `onHold`: close the menu, it's a drag. */
    onHoldMove?: () => void;
}) {
    const [dragging, setDragging] = useState<IngredientDragSource | null>(null);
    const [over, setOver] = useState<string | null>(null);
    const [copying, setCopying] = useState(false);
    const [mode, setMode] = useState<IngredientDragMode>(null);
    /** Whether the food being dragged was lifted by a finger. */
    const [byTouch, setByTouch] = useState(false);
    const ghostRef = useRef<HTMLDivElement>(null);
    const pointer = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0 });
    /** The lifted row's width, which a finger's card keeps. */
    const rowWidth = useRef(0);
    const latest = useRef({
        canDrop,
        onDrop,
        onReorder,
        onRemove,
        onHold,
        onHoldMove,
    });
    useLayoutEffect(() => {
        latest.current = {
            canDrop,
            onDrop,
            onReorder,
            onRemove,
            onHold,
            onHoldMove,
        };
    });
    // Lifts a food being held now (Android's own long press, `contextmenu`,
    // can come first); set while a list is watched.
    const holdNowRef = useRef<() => boolean>(() => false);

    // The ghost mounts after the drag starts: put it under the pointer. A
    // finger lifts it in place at the row's own size, a touch larger, as
    // iOS and Android lift a held item, held
    // at the point it was pressed (kept within the card, which is narrower
    // than the row); over the bin it shrinks onto that point, centred.
    useLayoutEffect(() => {
        const ghost = ghostRef.current;
        if (!dragging || !ghost) return;
        const card = ghost.firstElementChild as HTMLElement | null;
        if (byTouch && card) {
            // The row itself rises: the card keeps its width.
            card.style.width = `${rowWidth.current}px`;
            const { offsetX, offsetY } = pointer.current;
            const x = clamp(
                offsetX,
                FINGER_INSET,
                card.offsetWidth - FINGER_INSET,
            );
            const y = clamp(
                offsetY,
                FINGER_INSET,
                card.offsetHeight - FINGER_INSET,
            );
            pointer.current = { ...pointer.current, offsetX: x, offsetY: y };
            card.style.transformOrigin = `${x}px ${y}px`;
            // Over the bin it shrinks onto the fingertip, centred there.
            card.style.setProperty(
                '--to-finger-x',
                `${(x - card.offsetWidth / 2) * BIN_SCALE}px`,
            );
            card.style.setProperty(
                '--to-finger-y',
                `${(y - card.offsetHeight / 2) * BIN_SCALE}px`,
            );
        }
        placeGhost(ghost, pointer.current);
    }, [dragging, byTouch]);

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
        let holdTimer = 0;
        /** How far a finger has carried the lifted food. */
        let travel = 0;
        /** Whether the hold's menu is open (until the finger moves). */
        let menuOpen = false;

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
            if (next === 'remove') {
                document.body.dataset.ingredientRemoving = '';
                // A tick as the bin takes it, where phones can.
                if (press?.touch) navigator.vibrate?.(10);
            } else delete document.body.dataset.ingredientRemoving;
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
        /** Whether a finger holds the food over the remove bin. */
        function overBin() {
            if (!press?.touch) return false;
            const reach = binReach();
            const { x, y } = pointer.current;
            return Boolean(
                reach && x >= reach.left && x <= reach.right && y >= reach.top,
            );
        }
        /** Where a finger counts as over the bin: around it and below it. */
        function binReach() {
            const bin = press?.touch
                ? document.querySelector(`[${FOOD_REMOVE_ZONE}]`)
                : null;
            if (!bin) return null;
            const { left, right, top } = bin.getBoundingClientRect();
            return {
                left: left - BIN_MARGIN,
                right: right + BIN_MARGIN,
                top: top - BIN_MARGIN,
            };
        }
        function updateTarget() {
            const { x, y } = pointer.current;
            if (overBin()) {
                if (overId) {
                    overId = null;
                    setOver(null);
                }
                showReorder(null);
                setModeTo('remove');
                return;
            }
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
            setModeTo(
                press?.touch || contains(list!, x, y, AWAY_MARGIN)
                    ? null
                    : 'remove',
            );
        }
        // Scrolls while the pointer rests near an edge, then finds what is
        // under it now.
        function tick() {
            frame = 0;
            if (!started) return;
            const scroller = pageScroller();
            // Resting on the bin, the page holds still.
            if (scroller && !overBin()) {
                const { top, bottom: end } = scroller.getBoundingClientRect();
                // A finger scrolls down from above the bin, not inside it.
                const bottom = Math.min(end, binReach()?.top ?? end);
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
            if (event.button !== 0 || press) return;
            const target = event.target as Element;
            if (target.closest('[data-no-food-drag]')) return;
            const row = target.closest<HTMLElement>('[data-ingredient-drag]');
            const meal = row?.closest<HTMLElement>('[data-reorder-id]');
            if (!row || !meal || !list!.contains(row)) return;
            const bounds = row.getBoundingClientRect();
            const touch = event.pointerType !== 'mouse';
            const offsetX = event.clientX - bounds.left;
            const offsetY = event.clientY - bounds.top;
            press = {
                mealId: meal.dataset.reorderId!,
                index: Number(row.dataset.ingredientDrag),
                row,
                touch,
                x: event.clientX,
                y: event.clientY,
                // A finger lifts the food where it lies; a mouse carries
                // it by its corner, clear of the pointer.
                offsetX: touch ? offsetX : Math.min(offsetX, 48),
                offsetY: touch ? offsetY : Math.min(offsetY, 28),
                at: performance.now(),
            };
            pointer.current = {
                x: event.clientX,
                y: event.clientY,
                offsetX: press.offsetX,
                offsetY: press.offsetY,
            };
            if (touch) {
                row.dataset.pressing = '';
                holdTimer = window.setTimeout(liftHeld, LONG_PRESS_MS);
            }
            window.addEventListener('pointermove', onPointerMove);
            window.addEventListener('pointerup', onPointerUp);
            window.addEventListener('pointercancel', onPointerCancel);
            window.addEventListener('keydown', onKeyDown);
        }

        function onPointerMove(event: PointerEvent) {
            if (!press) return;
            // A finger is followed by touch events once lifted (pointer
            // events stop when the browser thinks of scrolling); before
            // that, moving means scrolling.
            if (press.touch) {
                if (
                    !started &&
                    Math.hypot(
                        event.clientX - press.x,
                        event.clientY - press.y,
                    ) > HOLD_TOLERANCE
                )
                    finish();
                return;
            }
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
                start();
            }
            event.preventDefault();
            setCopy(event.altKey);
            frame ||= requestAnimationFrame(tick);
        }

        function start() {
            if (!press) return;
            const source = press;
            started = true;
            own = measureOwn(source.row);
            window.getSelection()?.removeAllRanges();
            rowWidth.current = source.row.getBoundingClientRect().width;
            // The lifted card is drawn before its row empties, in the same
            // frame, so nothing flashes between them.
            flushSync(() => {
                setByTouch(source.touch);
                setDragging({ mealId: source.mealId, index: source.index });
            });
            source.row.dataset.dragSource = '';
            document.body.dataset.ingredientDragging = '';
        }

        /** A finger has held the food long enough: it lifts. */
        function liftHeld() {
            window.clearTimeout(holdTimer);
            holdTimer = 0;
            if (!press?.touch || started) return false;
            delete press.row.dataset.pressing;
            navigator.vibrate?.(10);
            travel = 0;
            start();
            // Its menu opens at once, while the finger is still down, as
            // iOS context menus and Android's home screen do: letting go
            // keeps it open, moving closes it and carries the food.
            menuOpen = Boolean(latest.current.onHold);
            latest.current.onHold?.(
                { mealId: press.mealId, index: press.index },
                { x: press.x, y: press.y },
            );
            document.addEventListener('touchmove', onTouchMove, {
                passive: false,
                capture: true,
            });
            document.addEventListener('touchend', onTouchEnd, true);
            document.addEventListener('touchcancel', onTouchEnd, true);
            return true;
        }
        holdNowRef.current = liftHeld;

        function onTouchMove(event: TouchEvent) {
            if (!press || event.touches.length !== 1) return;
            // Hold the page still while the food follows the finger.
            if (event.cancelable) event.preventDefault();
            const { clientX: x, clientY: y } = event.touches[0];
            travel = Math.max(travel, Math.hypot(x - press.x, y - press.y));
            if (menuOpen && travel > HOLD_TOLERANCE) {
                menuOpen = false;
                latest.current.onHoldMove?.();
            }
            pointer.current = { ...pointer.current, x, y };
            frame ||= requestAnimationFrame(tick);
        }
        function onTouchEnd(event: TouchEvent) {
            // No tap after a hold or drag: its focus change would close
            // the menu just opened, and its click would open the food.
            if (event.cancelable) event.preventDefault();
            release(false);
        }

        // A finger that has lifted the food carries on through touch
        // events, whatever the browser does with its pointer. One held
        // still a while is the system's own long press (Android's can
        // cancel the pointer before ours): it lifts, as a meal does.
        function onPointerCancel() {
            if (press?.touch && started) return;
            if (
                press?.touch &&
                performance.now() - press.at >= SYSTEM_HOLD_MS &&
                liftHeld()
            )
                return;
            finish();
        }

        function onPointerUp(event: PointerEvent) {
            // A lifted finger lets go through `touchend`.
            if (press?.touch && started) return;
            release(event.altKey);
        }

        function release(copyKey: boolean) {
            const source = press;
            // Held and let go: its menu, opened by the hold, stays.
            const held = Boolean(source?.touch) && travel <= HOLD_TOLERANCE;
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
            // Held and let go: it settles back into its row (its menu
            // stays), as a held meal does.
            else if (wasDragging && held) settleGhost(ghostRef.current);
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
            const food = { mealId: source.mealId, index: source.index };
            if (held) return;
            // `canDrop` already turned down the food's own meal.
            if (target) latest.current.onDrop(food, target, copyKey);
            else if (landing === 'remove') latest.current.onRemove(food);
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
            window.clearTimeout(holdTimer);
            holdTimer = 0;
            travel = 0;
            menuOpen = false;
            if (press) {
                delete press.row.dataset.dragSource;
                delete press.row.dataset.pressing;
            }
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
            window.removeEventListener('pointercancel', onPointerCancel);
            window.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('touchmove', onTouchMove, true);
            document.removeEventListener('touchend', onTouchEnd, true);
            document.removeEventListener('touchcancel', onTouchEnd, true);
        }

        list.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('keyup', onKeyUp);
        return () => {
            list.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('keyup', onKeyUp);
            holdNowRef.current = () => false;
            finish();
        };
    }, [enabled, listRef]);

    /** Lifts a food a finger is holding at once; false if none is. */
    function holdNow() {
        return holdNowRef.current();
    }

    return { dragging, over, copying, mode, byTouch, ghostRef, holdNow };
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

/**
 * A food held and let go settles back into its row, as a held meal does:
 * a copy of the ghost (which unmounts with the drag) eases to the row's
 * size as its shadow and the copy fade, while the row shows again.
 */
function settleGhost(ghost: HTMLElement | null) {
    if (!ghost || reducedMotion()) return;
    const copy = ghost.cloneNode(true) as HTMLElement;
    copy.firstElementChild?.classList.add('journal-ingredient-ghost-settle');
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

function clamp(value: number, min: number, max: number) {
    return Math.max(min, Math.min(value, Math.max(min, max)));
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
