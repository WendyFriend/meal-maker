import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useCloseTransition } from '../hooks/useCloseTransition';
import { useModalDialog } from '../hooks/useModalDialog';
import { useThemeColor } from '../hooks/useThemeColor';
import CloseIcon from './CloseIcon';
import ConfirmPopover from './ConfirmPopover';
import PhotoCaptionEditor, {
    type PhotoCaptionEditorHandle,
} from './PhotoCaptionEditor';
import PhotoStrip from './PhotoStrip';
import './PhotoViewer.css';

/**
 * Photos full screen on black, as in Photos: each whole (never cropped),
 * swiped through (arrow keys or the side buttons with a mouse), closed by a
 * tap on a photo, the ✕ or Esc. Below them, a strip of thumbnails
 * (`PhotoStrip`, reordered with `onReorder`) and, with `onMakeCover` /
 * `onRemove`, a toolbar that makes the shown photo the cover or removes it
 * (after a confirm). Each photo can have an optional caption, shown over its
 * bottom like a post's; with `onCaption`, tapping it (or "Add a caption…")
 * opens `PhotoCaptionEditor`.
 */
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
    const leave = useCloseTransition(panelRef);
    const close = () => leave(onClose);
    const editorRef = useRef<PhotoCaptionEditorHandle>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const [index, setIndex] = useState(startAt);
    const at = Math.min(index, photos.length - 1);
    const current = photos[at];
    const several = photos.length > 1;
    /** The photo on screen, kept on screen when the order changes. */
    const shownUrl = useRef(current);
    const order = photos.join('\n');
    const caption = captions?.[current] ?? '';
    const [editing, setEditing] = useState(false);
    // Browsers tint their bars with it; the caption editor keeps the app's own.
    useThemeColor(editing ? undefined : '#000000');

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
            data-captioning={editing ? '' : undefined}
            aria-label={several ? `${label}s` : label}
            tabIndex={-1}
            onCancel={(event) => {
                event.preventDefault();
                if (editing) editorRef.current?.cancel();
                else close();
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
                    if (!editing) close();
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
            {!editing && (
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
                        onClick={close}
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
                <div className="photo-viewer-bottom">
                    {(caption || onCaption) && (
                        <div className="photo-viewer-caption">
                            {onCaption ? (
                                <button
                                    type="button"
                                    className="photo-viewer-caption-text"
                                    data-empty={caption ? undefined : ''}
                                    aria-label={
                                        caption
                                            ? `Edit caption: ${caption}`
                                            : 'Add a caption'
                                    }
                                    onClick={() =>
                                        // It focuses its field, which must be in the tap.
                                        flushSync(() => setEditing(true))
                                    }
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
                        <PhotoStrip
                            photos={photos}
                            cover={cover}
                            at={at}
                            onShow={show}
                            onReorder={onReorder}
                        />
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
                                <ConfirmPopover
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
                                    action="Remove Photo"
                                    onConfirm={() => {
                                        // The last one takes the viewer with it.
                                        if (several) onRemove(current);
                                        else leave(() => onRemove(current));
                                    }}
                                />
                            )}
                        </div>
                    )}
                </div>
            )}
            {editing && (
                <PhotoCaptionEditor
                    ref={editorRef}
                    photo={current}
                    caption={caption}
                    fullPhoto={() =>
                        trackRef.current?.children[at]?.querySelector('img')
                    }
                    onSave={(text) => onCaption?.(current, text)}
                    onLeft={() => setEditing(false)}
                />
            )}
        </dialog>
    );
}
