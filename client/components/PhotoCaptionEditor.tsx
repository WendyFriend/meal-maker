import {
    useEffect,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
    type MouseEvent,
    type Ref,
} from 'react';
import { useAutoGrowTextarea } from '../hooks/useAutoGrowTextarea';
import { animate, MOTION } from '../utils/motion';
import { dismissKeyboard } from '../utils/revealAboveKeyboard';
import { isKeyboardOpen, isTouchScreen } from '../utils/touch';
import CloseIcon from './CloseIcon';
import { CancelButton, ConfirmButton } from './ConfirmCancelButtons';
import ConfirmPopover from './ConfirmPopover';
import './PhotoCaptionEditor.css';

export type PhotoCaptionEditorHandle = {
    /** As ✕: leaves, asking first if something changed. */
    cancel: () => void;
};

/**
 * A photo's caption being written, over the photo viewer as in Instagram:
 * ✕ "Edit Caption" ✓, then the photo with the field under it, above where an
 * on-screen keyboard opens (so the page never slides). ✓ saves (or Enter
 * with a keyboard; on touch screens Return is a new line); ✕, Back or Esc
 * cancels, asking first if something changed; a tap elsewhere only puts the
 * keyboard away, and one on the space around the caption goes on typing.
 *
 * Mount it with `flushSync` inside the tap that opens it: it focuses the
 * field as it mounts, and iOS opens a keyboard only inside a tap.
 */
export default function PhotoCaptionEditor({
    ref,
    photo,
    caption,
    fullPhoto,
    onSave,
    onLeft,
}: {
    ref?: Ref<PhotoCaptionEditorHandle>;
    photo: string;
    caption: string;
    /** The photo full size in the viewer, which it glides from and back to. */
    fullPhoto: () => Element | null | undefined;
    onSave: (caption: string) => void;
    /** Once gone from view. */
    onLeft: () => void;
}) {
    const editorRef = useRef<HTMLDivElement>(null);
    const headerRef = useRef<HTMLDivElement>(null);
    const bodyRef = useRef<HTMLDivElement>(null);
    const photoRef = useRef<HTMLImageElement>(null);
    const fieldRef = useRef<HTMLTextAreaElement>(null);
    const discardRef = useRef<HTMLButtonElement>(null);
    const entered = useRef(false);
    const leaving = useRef(false);
    /** Whether the tap under way began with the caption being typed. */
    const typing = useRef(false);
    const [touch] = useState(isTouchScreen);
    const [draft, setDraft] = useState(caption);
    const changed = draft.trim() !== caption.trim();
    useAutoGrowTextarea(fieldRef, true, draft);

    /**
     * The photo itself moves and scales between full size and its place here
     * (as Photos zooms) while the rest fades. The field only fades, never
     * moves, so iOS Safari has nothing to slide the page for; and only
     * opacity and transform change, which keep running while a keyboard
     * opening freezes the page.
     */
    function glide(way: 'in' | 'out', done?: () => void) {
        const play = (
            element: Element | null,
            away: Keyframe,
            here: Keyframe,
            options?: KeyframeAnimationOptions,
            then?: () => void,
        ) =>
            animate(
                element,
                way === 'in' ? [away, here] : [here, away],
                {
                    duration: MOTION.screen,
                    fill: way === 'in' ? 'backwards' : 'forwards',
                    ...options,
                },
                then,
            );
        const full = fullPhoto()?.getBoundingClientRect();
        const small = photoRef.current?.getBoundingClientRect();
        if (full?.width && small?.width) {
            const x = full.left - small.left;
            const y = full.top - small.top;
            const scale = `${full.width / small.width}, ${full.height / small.height}`;
            play(
                photoRef.current,
                {
                    transformOrigin: '0 0',
                    transform: `translate(${x}px, ${y}px) scale(${scale})`,
                },
                { transformOrigin: '0 0', transform: 'none' },
            );
        }
        const faded = { opacity: 0 };
        const shown = { opacity: 1 };
        play(headerRef.current, faded, shown);
        play(fieldRef.current, faded, shown);
        // The background, apart so it fades alone.
        play(
            editorRef.current,
            faded,
            shown,
            { pseudoElement: '::before' },
            done,
        );
    }

    useLayoutEffect(() => {
        // Once: after the field is sized (above), still inside the tap.
        if (entered.current) return;
        entered.current = true;
        // The motion first: it keeps running while the keyboard opening
        // freezes the page.
        glide('in');
        const field = fieldRef.current;
        field?.focus({ preventScroll: true });
        field?.setSelectionRange(field.value.length, field.value.length);
    });

    // Once the keyboard is up, the field may grow down to it, then scrolls.
    // Only its largest height changes, so nothing moves.
    useEffect(() => {
        const field = fieldRef.current;
        const viewport = window.visualViewport;
        if (!touch || !field || !viewport) return;
        const fit = () => {
            // Until a keyboard shrinks the view, its place is unknown.
            if (!isKeyboardOpen()) return;
            const bottom = viewport.offsetTop + viewport.height;
            const room = bottom - field.getBoundingClientRect().top - 16;
            field.style.setProperty(
                '--caption-room',
                `${Math.max(44, Math.floor(room))}px`,
            );
        };
        fit();
        viewport.addEventListener('resize', fit);
        return () => viewport.removeEventListener('resize', fit);
    }, [touch]);

    function leave(save: boolean) {
        if (leaving.current) return;
        leaving.current = true;
        dismissKeyboard();
        if (save) onSave(draft);
        glide('out', onLeft);
    }

    /** Unsaved changes are asked about first (the ✕'s popover). */
    function cancel() {
        if (changed) discardRef.current?.click();
        else leave(false);
    }
    useImperativeHandle(ref, () => ({ cancel }));

    function onTap({ target }: MouseEvent) {
        const field = fieldRef.current;
        if (target === field || (target as Element).closest('button')) return;
        // Also to open a keyboard again: focusing a focused field doesn't.
        if (document.activeElement === field) dismissKeyboard();
        if (!typing.current && target === bodyRef.current)
            field?.focus({ preventScroll: true });
    }

    return (
        <div
            ref={editorRef}
            className="photo-caption-editor"
            onPointerDownCapture={() => {
                // Android's Back hides the keyboard but keeps the focus.
                typing.current =
                    document.activeElement === fieldRef.current &&
                    (!touch || !window.visualViewport || isKeyboardOpen());
            }}
            onClick={onTap}
        >
            {/* Pressing ✕ / ✓ leaves the keyboard up meanwhile. */}
            <div
                ref={headerRef}
                className="photo-caption-header"
                onPointerDown={(event) => event.preventDefault()}
                onMouseDown={(event) => event.preventDefault()}
            >
                {changed ? (
                    <ConfirmPopover
                        trigger={<CloseIcon />}
                        triggerRef={discardRef}
                        triggerClassName="action-icon-button action-icon-button-cancel"
                        triggerLabel="Cancel caption"
                        triggerTitle="Cancel caption"
                        label="Discard changes?"
                        action="Discard Changes"
                        onConfirm={() => leave(false)}
                    />
                ) : (
                    <CancelButton
                        label="Cancel caption"
                        onClick={() => leave(false)}
                    />
                )}
                <p>{caption ? 'Edit Caption' : 'Add Caption'}</p>
                <ConfirmButton
                    label="Save caption"
                    onClick={() => leave(true)}
                />
            </div>
            <div ref={bodyRef} className="photo-caption-body">
                <img
                    ref={photoRef}
                    className="photo-caption-photo"
                    src={photo}
                    alt=""
                />
                <textarea
                    ref={fieldRef}
                    className="photo-caption-field"
                    aria-label="Caption"
                    placeholder="Write a caption…"
                    maxLength={500}
                    enterKeyHint={touch ? 'enter' : 'done'}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                        // Choosing a word as it is composed (e.g. Chinese).
                        if (event.nativeEvent.isComposing) return;
                        if (
                            event.key === 'Enter' &&
                            !event.shiftKey &&
                            !touch
                        ) {
                            event.preventDefault();
                            leave(true);
                        } else if (event.key === 'Escape') {
                            event.preventDefault();
                            event.stopPropagation();
                            cancel();
                        }
                    }}
                />
            </div>
        </div>
    );
}
