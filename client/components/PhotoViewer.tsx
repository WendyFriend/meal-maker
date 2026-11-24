import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useAutoGrowTextarea } from '../hooks/useAutoGrowTextarea';
import { dismissKeyboard } from '../utils/revealAboveKeyboard';
import { CancelButton, ConfirmButton } from './ConfirmCancelButtons';
import { useModalDialog } from '../hooks/useModalDialog';
import CloseIcon from './CloseIcon';
import Popover from './Popover';
import './CollectionSelection.css';
import './PhotoViewer.css';

/**
 * Photos full screen on black, as in Photos: each whole (never cropped),
 * swiped through (arrow keys or the side buttons with a mouse), closed by a
 * tap on a photo, the ✕ or Esc. With `onMakeCover` / `onRemove`, a toolbar
 * makes the shown photo the cover or removes it (after a confirm). With
 * `onReorder`, the thumbnail strip reorders as in Photos: a mouse drags a
 * thumbnail, touch holds it to lift it first (so a swipe still scrolls the
 * strip), and Alt+Arrow moves the focused one. Each photo can have an
 * optional caption, shown over its bottom like a post's; with `onCaption`,
 * tapping it (or "Add a caption…") edits it right there, in the same place
 * and type, with the strip and toolbar hidden meanwhile and ✕ "Edit
 * Caption" ✓ in the top bar: ✓ or a tap elsewhere
 * saves (or Enter with a keyboard; on touch screens Return is a new line),
 * ✕ or Esc cancels, an emptied one goes.
 */
/** Room between a caption being typed and the on-screen keyboard. */
const KEYBOARD_GAP = 48;
/** How long to wait for an on-screen keyboard before assuming none. */
const NO_KEYBOARD_MS = 900;
/** The on-screen keyboard's height last time, to place the caption early. */
let knownKeyboard = 0;

/** A phone keyboard with its suggestions bar, before one has been seen. */
function predictedKeyboard() {
    return Math.round(window.innerHeight * 0.42);
}

/** A thumbnail's width plus the strip's gap (see PhotoViewer.css). */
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

export default function PhotoViewer({
    photos,
    cover,
    startAt = 0,
    label,
    busy = false,
    onMakeCover,
    onRemove,
    onReorder,
    captions,
    onCaption,
    onClose,
}: {
    photos: string[];
    cover?: string;
    startAt?: number;
    /** What they are photos of, e.g. "Recipe photo". */
    label: string;
    busy?: boolean;
    onMakeCover?: (url: string) => void;
    onRemove?: (url: string) => void;
    /** The photos in their new order. */
    onReorder?: (photos: string[]) => void;
    /** Captions by photo URL. */
    captions?: Record<string, string>;
    /** Saves a photo's caption (empty clears it). */
    onCaption?: (url: string, caption: string) => void;
    onClose: () => void;
}) {
    const panelRef = useModalDialog();
    const trackRef = useRef<HTMLDivElement>(null);
    const stripRef = useRef<HTMLDivElement>(null);
    const [index, setIndex] = useState(startAt);
    const at = Math.min(index, photos.length - 1);
    const current = photos[at];
    const several = photos.length > 1;
    const drag = useRef<ThumbDrag | null>(null);
    /** A drag ends with a click on the thumbnail; it must not jump to it. */
    const dragged = useRef(false);
    const [lifted, setLifted] = useState<number>();
    /** The photo on screen, kept on screen when the order changes. */
    const shownUrl = useRef(current);
    const order = photos.join('\n');
    const caption = captions?.[current] ?? '';
    const captionRef = useRef<HTMLTextAreaElement>(null);
    const [editing, setEditing] = useState(false);
    /**
     * On touch screens Return starts a new line, as in Instagram's or
     * WhatsApp's captions, and a tap elsewhere saves; with a keyboard,
     * Enter saves and Shift+Enter starts a new line.
     */
    const [touch] = useState(
        () => window.matchMedia?.('(pointer: coarse)').matches ?? false,
    );
    const [draft, setDraft] = useState('');
    const cancelled = useRef(false);
    /** The tap that ended an edit must not also close the viewer. */
    const justEdited = useRef(false);
    const bottomRef = useRef<HTMLDivElement>(null);
    const captionBoxRef = useRef<HTMLDivElement>(null);
    useAutoGrowTextarea(captionRef, editing, draft);

    /**
     * Moves the caption bar so the caption sits KEYBOARD_GAP above a keyboard
     * this tall (0: back in place). Only a transform, so nothing reflows.
     */
    function liftCaption(keyboard: number, animate: boolean) {
        const bottom = bottomRef.current;
        const box = captionBoxRef.current;
        if (!bottom || !box) return;
        // What sits under the caption in the bar (hidden while editing).
        const below =
            bottom.getBoundingClientRect().bottom -
            box.getBoundingClientRect().bottom;
        const distance = keyboard
            ? Math.max(0, keyboard + KEYBOARD_GAP - below)
            : 0;
        bottom.style.transition = animate ? '' : 'none';
        bottom.style.transform = distance ? `translateY(${-distance}px)` : '';
        if (!animate) {
            // Apply at once, then animate later moves again.
            void bottom.offsetHeight;
            bottom.style.transition = '';
        }
    }

    // As in WhatsApp, Telegram or iMessage, the keyboard only covers the
    // photo: the photo, count and ✕ stay still while the caption rides above
    // the keyboard. The caption is already placed there before the keyboard
    // opens (see editCaption), so iOS Safari has no reason to slide the page;
    // once the keyboard's real height is known it is corrected, and should
    // Safari slide anyway (visualViewport.offsetTop) the viewer is moved back.
    useEffect(() => {
        const dialog = panelRef.current;
        const viewport = window.visualViewport;
        if (!editing || !dialog || !viewport) return;
        let seen = false;
        const fit = () => {
            const slid = Math.max(0, viewport.offsetTop);
            dialog.style.transform = slid ? `translateY(${slid}px)` : '';
            const keyboard = Math.max(0, dialog.clientHeight - viewport.height);
            if (keyboard > 0) {
                seen = true;
                knownKeyboard = keyboard;
                liftCaption(keyboard, true);
            } else if (seen) liftCaption(0, true);
        };
        // No on-screen keyboard came (a hardware one): settle back.
        const settle = window.setTimeout(() => {
            if (!seen) liftCaption(0, true);
        }, NO_KEYBOARD_MS);
        viewport.addEventListener('resize', fit);
        viewport.addEventListener('scroll', fit);
        return () => {
            window.clearTimeout(settle);
            viewport.removeEventListener('resize', fit);
            viewport.removeEventListener('scroll', fit);
            dialog.style.transform = '';
            // Down with the keyboard as it closes.
            liftCaption(0, true);
        };
    }, [editing, panelRef]);

    function editCaption() {
        if (!onCaption) return;
        cancelled.current = false;
        // Focus inside the tap so mobile keyboards open.
        flushSync(() => {
            setDraft(caption);
            setEditing(true);
        });
        const field = captionRef.current;
        // On a touch screen, put the caption where it will be typed before
        // the keyboard opens (it fades in there), so Safari doesn't slide
        // the page to keep it in view.
        if (touch) liftCaption(knownKeyboard || predictedKeyboard(), false);
        field?.focus({ preventScroll: true });
        field?.setSelectionRange(field.value.length, field.value.length);
    }

    /** Leaving the field (Enter, a tap elsewhere) saves unless cancelled. */
    function endCaption() {
        if (!cancelled.current) onCaption?.(current, draft);
        cancelled.current = false;
        setEditing(false);
        justEdited.current = true;
        requestAnimationFrame(() => {
            justEdited.current = false;
        });
    }

    function cancelCaption() {
        cancelled.current = true;
        dismissKeyboard();
    }

    // Open on the starting photo, without a visible scroll.
    useLayoutEffect(() => {
        const track = trackRef.current;
        if (track) track.scrollLeft = startAt * track.clientWidth;
    }, [startAt]);

    // After a reorder, stay on the same photo at its new place.
    useLayoutEffect(() => {
        const track = trackRef.current;
        const moved = photos.indexOf(shownUrl.current);
        if (!track || moved < 0) return;
        track.scrollLeft = moved * track.clientWidth;
        setIndex(moved);
        // Only the order matters here, not each swipe.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [order]);
    useEffect(() => {
        shownUrl.current = current;
    }, [current]);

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
    }, [several]);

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

    function show(next: number) {
        const track = trackRef.current;
        if (!track || next < 0 || next >= photos.length) return;
        track.scrollTo?.({
            left: next * track.clientWidth,
            behavior: 'smooth',
        });
    }

    return (
        <dialog
            ref={panelRef}
            className="photo-viewer"
            aria-label={several ? `${label}s` : label}
            tabIndex={-1}
            onCancel={(event) => {
                event.preventDefault();
                if (editing) cancelCaption();
                else onClose();
            }}
            onKeyDown={(event) => {
                if (event.target instanceof HTMLTextAreaElement) return;
                if (event.key === 'ArrowRight') show(at + 1);
                else if (event.key === 'ArrowLeft') show(at - 1);
            }}
        >
            <div
                ref={trackRef}
                className="photo-viewer-track"
                onScroll={(event) => {
                    const track = event.currentTarget;
                    setIndex(
                        Math.round(track.scrollLeft / (track.clientWidth || 1)),
                    );
                }}
                onClick={() => {
                    if (!editing && !justEdited.current) onClose();
                }}
            >
                {photos.map((url, position) => (
                    <div
                        key={url}
                        className="photo-viewer-slide"
                        aria-hidden={position !== at}
                    >
                        <img
                            className="photo-viewer-image"
                            src={url}
                            alt={
                                several
                                    ? `${label} ${position + 1} of ${photos.length}`
                                    : label
                            }
                            loading={
                                Math.abs(position - startAt) > 1
                                    ? 'lazy'
                                    : undefined
                            }
                        />
                    </div>
                ))}
            </div>
            {editing ? (
                // ✕ "Edit Caption" ✓, as for names elsewhere in the app.
                // Pressing them keeps focus in the field, so leaving it
                // doesn't save before ✕ can cancel.
                <div
                    className="photo-viewer-edit-header"
                    onPointerDown={(event) => event.preventDefault()}
                    onMouseDown={(event) => event.preventDefault()}
                >
                    <CancelButton
                        label="Cancel caption"
                        onClick={cancelCaption}
                    />
                    <p>{caption ? 'Edit Caption' : 'Add Caption'}</p>
                    <ConfirmButton
                        label="Save caption"
                        onClick={dismissKeyboard}
                    />
                </div>
            ) : (
                <>
                    {several && (
                        <p className="photo-viewer-count" aria-live="polite">
                            {at + 1} of {photos.length}
                        </p>
                    )}
                    <button
                        type="button"
                        className="photo-viewer-close"
                        aria-label="Close"
                        title="Close"
                        onClick={onClose}
                    >
                        <CloseIcon />
                    </button>
                </>
            )}
            {several && (
                <>
                    <button
                        type="button"
                        className="photo-viewer-step photo-viewer-previous"
                        aria-label="Previous photo"
                        title="Previous photo"
                        disabled={at === 0}
                        onClick={() => show(at - 1)}
                    >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="m15 5-7 7 7 7" />
                        </svg>
                    </button>
                    <button
                        type="button"
                        className="photo-viewer-step photo-viewer-next"
                        aria-label="Next photo"
                        title="Next photo"
                        disabled={at === photos.length - 1}
                        onClick={() => show(at + 1)}
                    >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="m9 5 7 7-7 7" />
                        </svg>
                    </button>
                </>
            )}
            {(several || onMakeCover || onRemove || caption) && (
                <div
                    ref={bottomRef}
                    className="photo-viewer-bottom"
                    data-editing={editing ? '' : undefined}
                >
                    {(caption || onCaption) && (
                        <div
                            ref={captionBoxRef}
                            className="photo-viewer-caption"
                        >
                            {editing ? (
                                <textarea
                                    ref={captionRef}
                                    className="photo-viewer-caption-text photo-viewer-caption-field"
                                    aria-label="Caption"
                                    placeholder="Add a caption…"
                                    rows={1}
                                    maxLength={500}
                                    enterKeyHint={touch ? 'enter' : 'done'}
                                    value={draft}
                                    onChange={(event) =>
                                        setDraft(event.target.value)
                                    }
                                    onKeyDown={(event) => {
                                        if (
                                            event.key === 'Enter' &&
                                            !event.shiftKey &&
                                            !touch
                                        ) {
                                            event.preventDefault();
                                            event.currentTarget.blur();
                                        } else if (event.key === 'Escape') {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            cancelCaption();
                                        }
                                    }}
                                    onBlur={endCaption}
                                />
                            ) : onCaption ? (
                                <button
                                    type="button"
                                    className="photo-viewer-caption-text"
                                    data-empty={caption ? undefined : ''}
                                    aria-label={
                                        caption
                                            ? `Edit caption: ${caption}`
                                            : 'Add a caption'
                                    }
                                    onClick={editCaption}
                                >
                                    {caption || 'Add a caption…'}
                                </button>
                            ) : (
                                <p className="photo-viewer-caption-text">
                                    {caption}
                                </p>
                            )}
                        </div>
                    )}
                    {several && (
                        <div
                            ref={stripRef}
                            className="photo-viewer-strip"
                            role="group"
                            aria-label="All photos"
                            data-dragging={
                                lifted === undefined ? undefined : ''
                            }
                        >
                            {photos.map((url, position) => (
                                <button
                                    key={url}
                                    type="button"
                                    className="photo-viewer-thumb"
                                    aria-label={`Photo ${position + 1}${url === cover ? ', cover' : ''}`}
                                    aria-current={position === at || undefined}
                                    aria-keyshortcuts={
                                        onReorder
                                            ? 'Alt+ArrowLeft Alt+ArrowRight'
                                            : undefined
                                    }
                                    data-lifted={
                                        lifted === position ? '' : undefined
                                    }
                                    onClick={() => {
                                        if (dragged.current) {
                                            dragged.current = false;
                                            return;
                                        }
                                        show(position);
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
                                        if (!onReorder || event.button !== 0)
                                            return;
                                        dragged.current = false;
                                        const state: ThumbDrag = {
                                            pointerId: event.pointerId,
                                            thumb: event.currentTarget,
                                            from: position,
                                            startX: event.clientX,
                                            startY: event.clientY,
                                            mouse:
                                                event.pointerType === 'mouse',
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
                                        if (
                                            !state ||
                                            state.pointerId !== event.pointerId
                                        )
                                            return;
                                        const dx = event.clientX - state.startX;
                                        if (!state.lifted) {
                                            const dy =
                                                event.clientY - state.startY;
                                            if (state.mouse && Math.abs(dx) > 4)
                                                lift(state);
                                            else if (
                                                !state.mouse &&
                                                Math.hypot(dx, dy) > 8
                                            ) {
                                                // A swipe: scroll the strip.
                                                endDrag(false);
                                                return;
                                            } else return;
                                        }
                                        paint(state, dx);
                                    }}
                                    onPointerUp={(event) =>
                                        endDrag(true, event.clientX)
                                    }
                                    onPointerCancel={() => endDrag(false)}
                                >
                                    <img
                                        src={url}
                                        alt=""
                                        loading="lazy"
                                        draggable={false}
                                    />
                                </button>
                            ))}
                        </div>
                    )}
                    {(onMakeCover || onRemove) && (
                        <div className="photo-viewer-toolbar">
                            {onMakeCover && several && (
                                <button
                                    type="button"
                                    className="photo-viewer-cover"
                                    disabled={busy || current === cover}
                                    onClick={() => onMakeCover(current)}
                                >
                                    <svg viewBox="0 0 24 24" aria-hidden="true">
                                        <path d="m12 2.5 2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.52l-5.88 3.09 1.12-6.55-4.76-4.64 6.58-.96L12 2.5Z" />
                                    </svg>
                                    {current === cover
                                        ? 'Cover Photo'
                                        : 'Make Cover Photo'}
                                </button>
                            )}
                            {onRemove && (
                                <Popover
                                    trigger={
                                        <svg
                                            viewBox="0 0 24 24"
                                            aria-hidden="true"
                                        >
                                            <path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                                        </svg>
                                    }
                                    triggerClassName="photo-viewer-remove"
                                    triggerLabel="Remove photo"
                                    triggerTitle="Remove photo"
                                    triggerDisabled={busy}
                                    label="Remove this photo?"
                                    panelClassName="collection-delete-confirm"
                                    width={220}
                                >
                                    {(close) => (
                                        <button
                                            type="button"
                                            className="collection-delete-confirm-button"
                                            onClick={() => {
                                                close();
                                                onRemove(current);
                                            }}
                                        >
                                            Remove Photo
                                        </button>
                                    )}
                                </Popover>
                            )}
                        </div>
                    )}
                </div>
            )}
        </dialog>
    );
}
