import { useLayoutEffect, useRef, useState, type ChangeEvent } from 'react';
import type {
    JournalEntry,
    MealNote as Note,
} from '../../shared/types/journal';
import { ActionSheetIcon } from '../components/ActionSheet';
import ActionToast from '../components/ActionToast';
import { successToastColors } from '../components/actionToastColors';
import LoadingSpinner from '../components/LoadingSpinner';
import PhotoViewer from '../components/PhotoViewer';
import { useAccountGate } from '../auth/AccountGate';
import { useAutoGrowTextarea } from '../hooks/useAutoGrowTextarea';
import { preparePhoto, uploadPhoto } from '../services/photoService';
import { revealAboveKeyboard } from '../utils/revealAboveKeyboard';
import { isPhone } from '../utils/touch';

/**
 * Resolves once `url` is loaded, or failed or slow (at most 4s): the tile
 * shows it either way.
 */
function loaded(url: string): Promise<void> {
    const image = new Image();
    image.src = url;
    return Promise.race([
        (image.decode?.() ?? Promise.resolve()).catch(() => undefined),
        new Promise<void>((resolve) => setTimeout(resolve, 4000)),
    ]);
}

/**
 * How a My Diary meal went, to look back on: its photos, then a line in the
 * person's own words ("so yummy, again!", "less salt next time"). Like a
 * note in Notes there is nothing to open or confirm: the line is always a
 * field (an underline shows while typing), saved when it is left, and the
 * photo icon beside it, shown only while writing (as in Apple Journal's
 * keyboard bar, so a tap on the ingredients' ＋ above never hits it), adds
 * them. `onChange` shows a change at once and
 * throws if it could not be saved.
 */
export default function MealNote({
    entry,
    disabled = false,
    onChange,
}: {
    entry: JournalEntry;
    disabled?: boolean;
    onChange: (note: Note) => Promise<void>;
}) {
    // On a shared day, a guest's photos need an account to go anywhere.
    const accountGate = useAccountGate();
    const field = useRef<HTMLTextAreaElement>(null);
    const fileInput = useRef<HTMLInputElement>(null);
    const saved = entry.note ?? '';
    const [draft, setDraft] = useState<string>();
    const text = draft ?? saved;
    const photos = entry.photoUrls ?? [];
    // Photos after the latest change, so uploads finishing later add to it.
    const latestPhotos = useRef(photos);
    useLayoutEffect(() => {
        latestPhotos.current = photos;
    });
    const [uploading, setUploading] = useState<string[]>([]);
    const [viewing, setViewing] = useState<number>();
    const [failed, setFailed] = useState<{ key: number; message: string }>();
    useAutoGrowTextarea(field, true, text);

    function fail(message: string) {
        setFailed((current) => ({ key: (current?.key ?? 0) + 1, message }));
    }

    function save() {
        if (draft === undefined) return;
        setDraft(undefined);
        if (draft.trim() === saved.trim()) return;
        onChange({ note: draft }).catch(() =>
            fail('Could not save the note. Try again.'),
        );
    }

    async function addPhotos(event: ChangeEvent<HTMLInputElement>) {
        const files = [...(event.target.files ?? [])];
        // Picking the same photo again must still fire.
        event.target.value = '';
        if (!files.length) return;
        let prepared: Blob[];
        try {
            prepared = await Promise.all(files.map(preparePhoto));
        } catch {
            fail('Could not read that photo. Please try another.');
            return;
        }
        const previews = prepared.map((photo) => URL.createObjectURL(photo));
        setUploading((current) => [...current, ...previews]);
        // Safe to call twice.
        const settle = () => {
            setUploading((current) =>
                current.filter((preview) => !previews.includes(preview)),
            );
            // After the tiles that showed them are gone.
            setTimeout(() =>
                previews.forEach((preview) => URL.revokeObjectURL(preview)),
            );
        };
        try {
            const urls = await Promise.all(prepared.map(uploadPhoto));
            // Load the uploaded photos first, so each preview turns into its
            // photo in place rather than a blank tile.
            await Promise.all(urls.map(loaded));
            // `onChange` shows them at once; the previews go in that same
            // render, so the photo is never shown twice while it saves.
            const saving = onChange({
                photoUrls: [...latestPhotos.current, ...urls],
            });
            settle();
            await saving;
        } catch {
            fail('Could not save the photo. Please try again.');
        } finally {
            settle();
        }
    }

    function removePhoto(url: string) {
        const rest = latestPhotos.current.filter((photo) => photo !== url);
        if (!rest.length) setViewing(undefined);
        onChange({ photoUrls: rest }).catch(() =>
            fail('Could not remove the photo. Please try again.'),
        );
    }

    return (
        <div className="journal-meal-note">
            {(photos.length > 0 || uploading.length > 0) && (
                <ul className="journal-meal-note-photos">
                    {photos.map((url, index) => (
                        <li key={url}>
                            <button
                                type="button"
                                className="journal-meal-note-photo"
                                aria-label={`View photo ${index + 1} of ${entry.mealName}`}
                                onClick={() => setViewing(index)}
                            >
                                <img src={url} alt="" decoding="async" />
                            </button>
                        </li>
                    ))}
                    {uploading.map((preview) => (
                        <li key={preview}>
                            <span className="journal-meal-note-photo">
                                <img src={preview} alt="" />
                                <span className="journal-meal-note-photo-busy">
                                    <LoadingSpinner size="small" />
                                </span>
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            <div className="journal-meal-note-line">
                <textarea
                    ref={field}
                    className="journal-meal-note-field"
                    rows={1}
                    value={text}
                    placeholder="How was it?"
                    aria-label={`Note about ${entry.mealName}`}
                    enterKeyHint="enter"
                    disabled={disabled}
                    onChange={(event) => setDraft(event.target.value)}
                    onFocus={(event) => {
                        setDraft(saved);
                        // As adding an ingredient: on a phone it glides up
                        // under the header once, instead of chasing the
                        // keyboard as it opens.
                        if (isPhone())
                            revealAboveKeyboard(
                                event.currentTarget,
                                undefined,
                                'top',
                            );
                        else revealAboveKeyboard(event.currentTarget, 24);
                    }}
                    onBlur={save}
                    onKeyDown={(event) => {
                        if (event.key !== 'Escape') return;
                        event.preventDefault();
                        // Put back what was saved, then leave.
                        setDraft(saved);
                        requestAnimationFrame(() => field.current?.blur());
                    }}
                />
                <button
                    type="button"
                    className="journal-meal-note-add-photo"
                    aria-label={`Add photos of ${entry.mealName}`}
                    title="Add photos"
                    disabled={disabled}
                    // Keep the note focused (and the button shown, as it is
                    // only while writing) through the tap.
                    onPointerDown={(event) => event.preventDefault()}
                    onClick={() => {
                        if (accountGate?.()) return;
                        fileInput.current?.click();
                    }}
                >
                    <ActionSheetIcon symbol="photo" />
                </button>
            </div>
            <input
                ref={fileInput}
                className="photo-picker-input"
                type="file"
                accept="image/*"
                multiple
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => void addPhotos(event)}
            />
            {viewing !== undefined && photos.length > 0 && (
                <PhotoViewer
                    photos={photos}
                    startAt={Math.min(viewing, photos.length - 1)}
                    label="Meal photo"
                    onRemove={disabled ? undefined : removePhoto}
                    onClose={() => setViewing(undefined)}
                />
            )}
            {failed && (
                <ActionToast
                    key={failed.key}
                    message={failed.message}
                    placement="floating"
                    colors={successToastColors}
                    onClose={() => setFailed(undefined)}
                />
            )}
        </div>
    );
}
