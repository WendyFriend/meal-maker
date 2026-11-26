import { useEffect, useRef, useState } from 'react';
import './PhotoStrip.css';

/** A thumbnail's width plus the strip's gap (see PhotoStrip.css). */
const THUMB_PITCH = 54;
/** How long a touch holds a thumbnail before it lifts. */
const HOLD_MS = 300;

type ThumbDrag = {
    pointerId: number;
    thumb: HTMLElement;
    from: number;
    startX: number;
    startY: number;
    mouse: boolean;
    lifted: boolean;
    timer?: number;
};

/** Where a thumbnail dragged `dx` pixels from its place lands. */
function dropIndex({ from }: ThumbDrag, dx: number, count: number) {
    return Math.min(
        count - 1,
        Math.max(0, from + Math.round(dx / THUMB_PITCH)),
    );
}

/**
 * Every photo as a thumbnail, the shown one outlined and kept in view; a tap
 * shows it. With `onReorder` it reorders as in Photos: a mouse drags a
 * thumbnail, touch holds it to lift it first (so a swipe still scrolls the
 * strip), and Alt+Arrow moves the focused one.
 */
export default function PhotoStrip({
    photos,
    cover,
    at,
    onShow,
    onReorder,
}: {
    photos: string[];
    cover?: string;
    /** The shown photo's place. */
    at: number;
    onShow: (position: number) => void;
    /** The photos in their new order. */
    onReorder?: (photos: string[]) => void;
}) {
    const stripRef = useRef<HTMLDivElement>(null);
    const drag = useRef<ThumbDrag | null>(null);
    /** A drag ends with a click on the thumbnail; it must not jump to it. */
    const dragged = useRef(false);
    const [lifted, setLifted] = useState<number>();

    // A lifted thumbnail is dragged, not the strip: block touch scrolling
    // (needs a non-passive listener).
    useEffect(() => {
        const strip = stripRef.current;
        if (!strip) return;
        const hold = (event: TouchEvent) => {
            if (drag.current?.lifted) event.preventDefault();
        };
        strip.addEventListener('touchmove', hold, { passive: false });
        return () => strip.removeEventListener('touchmove', hold);
    }, []);

    // Keep the shown photo's thumbnail in view, centred when it can be.
    useEffect(() => {
        const strip = stripRef.current;
        const thumb = strip?.children[at] as HTMLElement | undefined;
        if (!strip || !thumb) return;
        strip.scrollTo?.({
            left:
                thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2,
            behavior: 'smooth',
        });
    }, [at]);

    function thumbs() {
        return [...(stripRef.current?.children ?? [])] as HTMLElement[];
    }

    function reorder(from: number, to: number) {
        if (!onReorder || from === to) return;
        const next = [...photos];
        next.splice(to, 0, ...next.splice(from, 1));
        onReorder(next);
    }

    /** Moves the lifted thumbnail with the pointer; the others make room. */
    function paint(state: ThumbDrag, dx: number) {
        const to = dropIndex(state, dx, photos.length);
        thumbs().forEach((thumb, position) => {
            const shift =
                position === state.from
                    ? dx
                    : position > state.from && position <= to
                      ? -THUMB_PITCH
                      : position < state.from && position >= to
                        ? THUMB_PITCH
                        : 0;
            thumb.style.transform = shift ? `translateX(${shift}px)` : '';
        });
    }

    function lift(state: ThumbDrag) {
        state.lifted = true;
        state.thumb.setPointerCapture?.(state.pointerId);
        setLifted(state.from);
    }

    function endDrag(drop: boolean, clientX = 0) {
        const state = drag.current;
        drag.current = null;
        if (!state) return;
        clearTimeout(state.timer);
        if (!state.lifted) return;
        dragged.current = true;
        // The others are already where the new order puts them: settle
        // without animating them back.
        for (const thumb of thumbs()) {
            thumb.style.transition = 'none';
            thumb.style.transform = '';
        }
        requestAnimationFrame(() => {
            for (const thumb of thumbs()) thumb.style.transition = '';
        });
        setLifted(undefined);
        if (drop)
            reorder(
                state.from,
                dropIndex(state, clientX - state.startX, photos.length),
            );
    }

    return (
        <div
            ref={stripRef}
            className="photo-strip"
            role="group"
            aria-label="All photos"
            data-dragging={lifted === undefined ? undefined : ''}
        >
            {photos.map((url, position) => (
                <button
                    key={url}
                    type="button"
                    className="photo-strip-thumb"
                    aria-label={`Photo ${position + 1}${url === cover ? ', cover' : ''}`}
                    aria-current={position === at || undefined}
                    aria-keyshortcuts={
                        onReorder ? 'Alt+ArrowLeft Alt+ArrowRight' : undefined
                    }
                    data-lifted={lifted === position ? '' : undefined}
                    onClick={() => {
                        if (dragged.current) {
                            dragged.current = false;
                            return;
                        }
                        onShow(position);
                    }}
                    onContextMenu={(event) => {
                        if (onReorder) event.preventDefault();
                    }}
                    onKeyDown={(event) => {
                        if (!onReorder || !event.altKey) return;
                        const step =
                            event.key === 'ArrowRight'
                                ? 1
                                : event.key === 'ArrowLeft'
                                  ? -1
                                  : 0;
                        if (!step) return;
                        event.preventDefault();
                        event.stopPropagation();
                        const to = position + step;
                        if (to >= 0 && to < photos.length)
                            reorder(position, to);
                    }}
                    onPointerDown={(event) => {
                        if (!onReorder || event.button !== 0) return;
                        dragged.current = false;
                        const state: ThumbDrag = {
                            pointerId: event.pointerId,
                            thumb: event.currentTarget,
                            from: position,
                            startX: event.clientX,
                            startY: event.clientY,
                            mouse: event.pointerType === 'mouse',
                            lifted: false,
                        };
                        drag.current = state;
                        if (!state.mouse)
                            state.timer = window.setTimeout(
                                () => lift(state),
                                HOLD_MS,
                            );
                    }}
                    onPointerMove={(event) => {
                        const state = drag.current;
                        if (!state || state.pointerId !== event.pointerId)
                            return;
                        const dx = event.clientX - state.startX;
                        if (!state.lifted) {
                            const dy = event.clientY - state.startY;
                            if (state.mouse && Math.abs(dx) > 4) lift(state);
                            else if (!state.mouse && Math.hypot(dx, dy) > 8) {
                                // A swipe: scroll the strip.
                                endDrag(false);
                                return;
                            } else return;
                        }
                        paint(state, dx);
                    }}
                    onPointerUp={(event) => endDrag(true, event.clientX)}
                    onPointerCancel={() => endDrag(false)}
                >
                    <img src={url} alt="" loading="lazy" draggable={false} />
                </button>
            ))}
        </div>
    );
}
