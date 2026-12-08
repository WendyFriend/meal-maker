import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { PhotoSet } from '../../shared/types/types';
import { photoList, preparePhoto } from '../services/photoService';
import { isTouchScreen } from '../utils/touch';
import { ActionSheetIcon, type ActionSheetSymbol } from './ActionSheet';
import ActionToast from './ActionToast';
import LoadingSpinner from './LoadingSpinner';
import Popover from './Popover';
import PhotoViewer from './PhotoViewer';
import { canAddPhoto, usePlus } from '../plus/plus';
import './PhotoPicker.css';

/** Saves a recipe's or food's photos (see `PhotoPicker`). */
export type PhotoActions = {
    /** Uploads new photos and adds them (the first becomes the cover if none). */
    add: (photos: Blob[]) => Promise<void>;
    /** Saves the remaining photos and the cover (after a remove or a new cover). */
    change: (next: PhotoSet) => Promise<void>;
};

/**
 * A recipe's or food's pictures, like a contact photo: without one, a quiet
 * "Add photo" line (as Notion's "Add cover"; nothing when read-only) offers
 * Take Photo (touch screens) and Choose Photos; with some, the cover
 * shows (with their count) and opens them full screen to swipe through,
 * make another the cover or remove one, while the photo badge adds more.
 * Changes show at once while `actions` save them; a failure puts the old
 * pictures back and says so.
 */
export default function PhotoPicker({
    photos,
    label,
    className = '',
    disabled = false,
    actions,
}: {
    photos: PhotoSet;
    /** What the photo is of, e.g. "recipe" ("Add recipe photo"). */
    label: string;
    className?: string;
    disabled?: boolean;
    /** Without it, read-only (a shared recipe): the photos open to view. */
    actions?: PhotoActions;
}) {
    const takeRef = useRef<HTMLInputElement>(null);
    const chooseRef = useRef<HTMLInputElement>(null);
    /** Shown while saving: a picked first photo, or the set after a change. */
    const [pending, setPending] = useState<PhotoSet>();
    const [preview, setPreview] = useState<string>();
    const [busy, setBusy] = useState(false);
    const [viewing, setViewing] = useState(false);
    const [failed, setFailed] = useState<{ key: number; message: string }>();
    const [broken, setBroken] = useState<string>();
    const [canTake] = useState(isTouchScreen);
    useEffect(
        () => () => {
            if (preview) URL.revokeObjectURL(preview);
        },
        [preview],
    );

    const { isPlus: plus } = usePlus();
    const shownSet = pending ?? photos;
    const list = photoList(shownSet).filter((url) => url !== broken);
    const cover =
        shownSet.photoUrl && shownSet.photoUrl !== broken
            ? shownSet.photoUrl
            : list[0];
    const shown = cover ?? preview;
    const captions = shownSet.photoCaptions;

    /** A new key each time, so a repeated failure shows its toast again. */
    function fail(message: string) {
        setFailed((current) => ({ key: (current?.key ?? 0) + 1, message }));
    }

    async function add(picked: File[]) {
        // Free accounts keep one photo; Plus adds more (plus.ts).
        const files = plus
            ? picked
            : picked.slice(0, Math.max(0, 1 - list.length));
        if (!files.length) return;
        let prepared: Blob[];
        try {
            prepared = await Promise.all(files.map(preparePhoto));
        } catch {
            fail(
                files.length > 1
                    ? 'Could not read those photos. Please try others.'
                    : 'Could not read that photo. Please try another.',
            );
            return;
        }
        setBusy(true);
        // The first photo shows at once; more join the set once saved.
        if (!cover) setPreview(URL.createObjectURL(prepared[0]));
        try {
            await actions?.add(prepared);
        } catch {
            fail(
                prepared.length > 1
                    ? 'Could not save the photos. Please try again.'
                    : 'Could not save the photo. Please try again.',
            );
        } finally {
            setBusy(false);
            setPreview(undefined);
        }
    }

    /** A set to save, keeping the captions (if any) unless replaced. */
    function setOf(
        photoUrls: string[],
        photoUrl: string | undefined,
        photoCaptions = captions,
    ): PhotoSet {
        return {
            photoUrl,
            photoUrls,
            ...(photoCaptions ? { photoCaptions } : {}),
        };
    }

    async function change(next: PhotoSet, message: string) {
        setBusy(true);
        setPending(next);
        if (!photoList(next).length) setViewing(false);
        try {
            await actions?.change(next);
        } catch {
            fail(message);
        } finally {
            setBusy(false);
            setPending(undefined);
        }
    }

    function remove(url: string) {
        const rest = list.filter((photo) => photo !== url);
        const restCaptions = captions && { ...captions };
        delete restCaptions?.[url];
        void change(
            setOf(rest, cover === url ? rest[0] : cover, restCaptions),
            'Could not remove the photo. Please try again.',
        );
    }

    function reorder(next: string[]) {
        void change(
            setOf(next, cover),
            'Could not reorder the photos. Please try again.',
        );
    }

    function makeCover(url: string) {
        void change(
            setOf(list, url),
            'Could not change the cover photo. Please try again.',
        );
    }

    /** Sets or clears (empty text) a photo's caption. */
    function caption(url: string, text: string) {
        const next = text.trim();
        if (next === (captions?.[url] ?? '')) return;
        const nextCaptions = { ...captions };
        if (next) nextCaptions[url] = next;
        else delete nextCaptions[url];
        void change(
            setOf(list, cover, nextCaptions),
            'Could not save the caption. Please try again.',
        );
    }

    function onFiles(event: ChangeEvent<HTMLInputElement>) {
        const files = [...(event.target.files ?? [])];
        // Picking the same file again must still fire.
        event.target.value = '';
        void add(files);
    }

    const choices: {
        id: 'take' | 'choose';
        text: string;
        symbol: ActionSheetSymbol;
    }[] = [
        {
            id: 'choose',
            text: plus ? 'Choose Photos' : 'Choose Photo',
            symbol: 'photo',
        },
    ];
    if (canTake)
        choices.unshift({ id: 'take', text: 'Take Photo', symbol: 'camera' });
    const image = shown && (
        <img
            className="meal-ingredient-thumbnail meal-ingredient-thumbnail-photo photo-picker-image"
            src={shown}
            alt=""
            decoding="async"
            onError={() => setBroken(shown)}
        />
    );
    const badge = (
        <span className="photo-picker-badge" aria-hidden="true">
            {/* The "Add photo" line's picture icon. */}
            <ActionSheetIcon symbol="photo" />
        </span>
    );
    const spinner = (
        <span className="photo-picker-busy">
            <LoadingSpinner size="small" />
        </span>
    );
    const menu = (
        <Popover
            trigger={
                shown ? (
                    badge
                ) : (
                    <>
                        <ActionSheetIcon symbol="photo" />
                        Add photo
                    </>
                )
            }
            triggerClassName={
                shown ? 'photo-picker-badge-button' : 'photo-picker-add'
            }
            triggerLabel={`Add ${label} photo`}
            triggerTitle="Add photo"
            triggerDisabled={disabled || busy}
            label={`${label} photo`}
            panelClassName="nutrition-fix-menu photo-picker-menu"
            width={220}
        >
            {(close) => (
                <ul className="nutrition-fix-options">
                    {choices.map(({ id, text, symbol }) => (
                        <li key={id}>
                            <button
                                type="button"
                                onClick={() => {
                                    close();
                                    const input =
                                        id === 'take' ? takeRef : chooseRef;
                                    input.current?.click();
                                }}
                            >
                                <ActionSheetIcon symbol={symbol} />
                                {text}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </Popover>
    );

    return (
        <>
            {shown ? (
                <span
                    className={`photo-picker photo-picker-viewable ${className}`.trim()}
                    data-has-photo=""
                >
                    <button
                        type="button"
                        className="photo-picker-view"
                        aria-label={
                            list.length > 1
                                ? `View ${label} photos (${list.length})`
                                : `View ${label} photo`
                        }
                        title={list.length > 1 ? 'View photos' : 'View photo'}
                        disabled={!cover}
                        onClick={() => setViewing(true)}
                    >
                        {image}
                        {list.length > 1 && (
                            <span
                                className="photo-picker-count"
                                aria-hidden="true"
                            >
                                <svg viewBox="0 0 24 24">
                                    <rect
                                        x="8"
                                        y="8"
                                        width="12"
                                        height="12"
                                        rx="2.5"
                                    />
                                    <path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" />
                                </svg>
                                {list.length}
                            </span>
                        )}
                    </button>
                    {busy
                        ? spinner
                        : actions &&
                          (plus ? (
                              menu
                          ) : (
                              // More photos are a Plus feature: the badge
                              // tells about it instead of opening the menu.
                              <button
                                  type="button"
                                  className="photo-picker-badge-button"
                                  aria-label={`Add ${label} photo`}
                                  title="Add photo"
                                  disabled={disabled}
                                  onClick={() => canAddPhoto(list.length)}
                              >
                                  {badge}
                              </button>
                          ))}
                </span>
            ) : (
                actions && <div className="photo-picker-add-row">{menu}</div>
            )}
            {viewing && list.length > 0 && (
                <PhotoViewer
                    photos={list}
                    cover={cover}
                    startAt={Math.max(0, list.indexOf(cover ?? ''))}
                    label={`${label[0].toUpperCase()}${label.slice(1)} photo`}
                    busy={busy}
                    onMakeCover={actions && makeCover}
                    onRemove={actions && remove}
                    onReorder={actions && reorder}
                    captions={captions}
                    onCaption={actions && caption}
                    onClose={() => setViewing(false)}
                />
            )}
            <input
                ref={takeRef}
                className="photo-picker-input"
                type="file"
                accept="image/*"
                capture="environment"
                tabIndex={-1}
                aria-hidden="true"
                onChange={onFiles}
            />
            <input
                ref={chooseRef}
                className="photo-picker-input"
                type="file"
                accept="image/*"
                multiple={plus}
                tabIndex={-1}
                aria-hidden="true"
                onChange={onFiles}
            />
            {failed && (
                <ActionToast
                    key={failed.key}
                    message={failed.message}
                    placement="floating"
                    onClose={() => setFailed(undefined)}
                />
            )}
        </>
    );
}
