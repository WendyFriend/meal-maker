import {
    useEffect,
    useRef,
    useState,
    type ChangeEvent,
    type KeyboardEvent,
    type PointerEvent,
    type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { ActionSheetIcon } from '../../components/ActionSheet';
import ActionToast from '../../components/ActionToast';
import LoadingSpinner from '../../components/LoadingSpinner';
import PhotoViewer from '../../components/PhotoViewer';
import { useAutoGrowTextarea } from '../../hooks/useAutoGrowTextarea';
import { useAccountGate } from '../../auth/AccountGate';
import { preparePhoto, uploadPhoto } from '../../services/photoService';
import { revealAboveKeyboard } from '../../utils/revealAboveKeyboard';
import { stepsOf, stepText, type RecipeStep } from '../../utils/recipeSteps';
import { stepTime } from '../../utils/stepTime';
import './MealInstructions.css';

export type InstructionEditor = {
    editing: boolean;
    disabled?: boolean;
    /**
     * Changes the steps, the one being typed included (saving drops empty
     * ones). An updater, so photos finishing together all land.
     */
    onChange: (update: (steps: RecipeStep[]) => RecipeStep[]) => void;
    /** Whether a step photo is still uploading (save waits for it). */
    onUploadingChange?: (uploading: boolean) => void;
};

/**
 * A recipe's steps, each a "Step N" label, its photos (big, on top) and its
 * text. Editing keeps that order: a step without a photo gets a big tile to
 * add one, and its text becomes an underlined field. With no steps yet, the
 * view shows the editor's first card (`onStartEditing`), so tapping its
 * photo or line starts editing with nothing moving.
 */
export default function MealInstructions({
    instructions,
    stepPhotos,
    editor,
    headerAction,
    onStartEditing,
    showTimes = false,
}: {
    instructions: string[];
    stepPhotos?: string[][];
    editor?: InstructionEditor;
    headerAction?: ReactNode;
    /** Enters edit mode, rendering it at once (called in flushSync). */
    onStartEditing?: () => void;
    /** A clock pill with each step's time, when it names one. */
    showTimes?: boolean;
}) {
    const steps = stepsOf(instructions, stepPhotos);
    const section = useRef<HTMLElement>(null);
    /** Starts editing within the tap, then acts on the editor's first card. */
    function startWith(control: 'photo' | 'text') {
        if (!onStartEditing) return;
        flushSync(onStartEditing);
        const card = section.current?.querySelector('.recipe-step-new');
        if (control === 'photo')
            card?.querySelector<HTMLButtonElement>(
                '.recipe-step-photo-add',
            )?.click();
        else card?.querySelector<HTMLTextAreaElement>('textarea')?.focus();
    }
    return (
        <section ref={section} className="meal-instructions" aria-label="Steps">
            <div className="meal-section-header">
                <h3>Steps</h3>
                {headerAction}
            </div>
            {editor?.editing ? (
                <StepsEditor steps={steps} editor={editor} />
            ) : (
                <StepsView
                    steps={steps}
                    onStart={onStartEditing ? startWith : undefined}
                    showTimes={showTimes}
                />
            )}
        </section>
    );
}

function StepsView({
    steps,
    onStart,
    showTimes,
}: {
    steps: RecipeStep[];
    onStart?: (control: 'photo' | 'text') => void;
    showTimes: boolean;
}) {
    const shown = steps
        .map((step) => ({ ...step, text: stepText(step.text) }))
        .filter(({ text, photos }) => text || photos.length);
    if (!shown.length && onStart)
        // The editor's first card, so starting to edit moves nothing.
        return (
            <ol className="recipe-steps">
                <li className="recipe-step recipe-step-new">
                    <span className="recipe-step-number" aria-hidden="true">
                        Step 1
                    </span>
                    <StepPhotos
                        photos={[]}
                        step={1}
                        addLabel="Add a step with a photo"
                        onAdd={() => onStart('photo')}
                    />
                    <button
                        type="button"
                        className="recipe-step-field recipe-step-start"
                        onClick={() => onStart('text')}
                    >
                        Describe this step
                    </button>
                </li>
            </ol>
        );
    if (!shown.length)
        return <p className="meal-instructions-empty">No steps yet.</p>;
    return (
        <ol className="recipe-steps">
            {shown.map((step, index) => {
                const time = showTimes ? stepTime(step.text) : undefined;
                return (
                    <li key={index} className="recipe-step">
                        <span className="recipe-step-number" aria-hidden="true">
                            <span className="recipe-step-word">Step </span>
                            {index + 1}
                        </span>
                        {/* aria-hidden: the step's text says it too. */}
                        {time && (
                            <span
                                className="recipe-step-time"
                                aria-hidden="true"
                            >
                                <svg viewBox="0 0 24 24">
                                    <circle cx="12" cy="12" r="8.5" />
                                    <path d="M12 7.5V12l3 2" />
                                </svg>
                                {time}
                            </span>
                        )}
                        <StepPhotos photos={step.photos} step={index + 1} />
                        {step.text && (
                            <p className="recipe-step-text">{step.text}</p>
                        )}
                    </li>
                );
            })}
        </ol>
    );
}

/**
 * A step's photos, big above its text: tap one to see them full screen.
 * While editing, ✕ removes one, and `onAdd` adds more: a big tile when the
 * step has none, else a tile beside them.
 */
function StepPhotos({
    photos,
    step,
    uploading = [],
    onRemove,
    onAdd,
    addLabel,
    disabled,
}: {
    photos: string[];
    step: number;
    uploading?: string[];
    onRemove?: (url: string) => void;
    onAdd?: () => void;
    addLabel?: string;
    disabled?: boolean;
}) {
    const [viewing, setViewing] = useState<number>();
    if (!photos.length && !onAdd) return null;
    const saved = photos.filter((url) => !uploading.includes(url));
    // The "Add photo" line's picture icon, as on the recipe's own photo.
    const photoIcon = <ActionSheetIcon symbol="photo" />;
    // Keeps the keyboard where it is.
    const keepFocus = (event: PointerEvent) => event.preventDefault();
    if (!photos.length)
        return onAdd ? (
            <button
                type="button"
                className="recipe-step-photo-add"
                aria-label={addLabel}
                disabled={disabled}
                onPointerDown={keepFocus}
                onClick={onAdd}
            >
                <span className="recipe-step-photo-add-title">
                    {photoIcon}
                    Step photo
                </span>
                <span className="recipe-step-photo-add-hint">
                    A clear photo makes a step easy to follow
                </span>
            </button>
        ) : null;

    return (
        <div
            className="recipe-step-photos"
            data-count={Math.min(photos.length, 2)}
        >
            {photos.map((url) => (
                <span key={url} className="recipe-step-photo">
                    <button
                        type="button"
                        className="recipe-step-photo-view"
                        aria-label={`View step ${step} photo`}
                        disabled={uploading.includes(url)}
                        onClick={() => setViewing(saved.indexOf(url))}
                    >
                        <img src={url} alt="" decoding="async" />
                    </button>
                    {uploading.includes(url) ? (
                        <span className="recipe-step-photo-busy">
                            <LoadingSpinner size="small" />
                        </span>
                    ) : (
                        onRemove && (
                            <button
                                type="button"
                                className="recipe-step-photo-remove"
                                aria-label={`Remove step ${step} photo`}
                                title="Remove photo"
                                onClick={() => onRemove(url)}
                            >
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M7 7l10 10M17 7 7 17" />
                                </svg>
                            </button>
                        )
                    )}
                </span>
            ))}
            {onAdd && (
                // More photos: a photo badge on the corner, as on a
                // recipe's own photo, so the first stays big.
                <button
                    type="button"
                    className="recipe-step-photo-badge"
                    aria-label={addLabel}
                    title="Add photo"
                    disabled={disabled}
                    onPointerDown={keepFocus}
                    onClick={onAdd}
                >
                    {photoIcon}
                </button>
            )}
            {viewing !== undefined && saved.length > 0 && (
                <PhotoViewer
                    photos={saved}
                    startAt={viewing}
                    label={`Step ${step} photo`}
                    onClose={() => setViewing(undefined)}
                />
            )}
        </div>
    );
}

function StepsEditor({
    steps,
    editor,
}: {
    steps: RecipeStep[];
    editor: InstructionEditor;
}) {
    const accountGate = useAccountGate();
    const fields = useRef<(HTMLTextAreaElement | null)[]>([]);
    const fileInput = useRef<HTMLInputElement>(null);
    const photoStep = useRef(0);
    const [uploading, setUploading] = useState<string[]>([]);
    // Uploads finishing after ✕ or ✓ must not touch the next edit.
    const open = useRef(true);
    useEffect(() => {
        open.current = true;
        return () => {
            open.current = false;
        };
    }, []);
    const [failed, setFailed] = useState(0);
    // The empty row at the end, where the next step is typed.
    const rows = [...steps, { text: '', photos: [] }];

    const onUploadingChange = editor.onUploadingChange;
    const busy = uploading.length > 0;
    useEffect(() => {
        onUploadingChange?.(busy);
    }, [busy, onUploadingChange]);
    useEffect(() => () => onUploadingChange?.(false), [onUploadingChange]);

    /**
     * Changes the steps (from the latest, so an upload finishing meanwhile
     * keeps its photo) and moves the caret, inside the key press.
     */
    function change(
        update: (current: RecipeStep[]) => RecipeStep[],
        focus?: { row: number; at: number },
    ) {
        flushSync(() => editor.onChange(update));
        if (!focus) return;
        const field = fields.current[focus.row];
        field?.focus({ preventScroll: true });
        field?.setSelectionRange(focus.at, focus.at);
    }

    /** The row's step: the empty one at the end until something is typed. */
    const stepAt = (current: RecipeStep[], row: number) =>
        current[row] ?? { text: '', photos: [] };

    function type(row: number, value: string) {
        // Pasted lines become steps of their own.
        const [first, ...more] = value.split(/\r?\n/);
        change((current) => {
            const next = [...current];
            next[row] = { ...stepAt(current, row), text: first };
            next.splice(
                row + 1,
                0,
                ...more
                    .filter((line) => line.trim())
                    .map((text) => ({ text, photos: [] })),
            );
            return next;
        });
    }

    function onKeyDown(row: number, event: KeyboardEvent<HTMLTextAreaElement>) {
        if (event.nativeEvent.isComposing) return;
        const {
            selectionStart: start,
            selectionEnd: end,
            value,
        } = event.currentTarget;
        const last = row === steps.length;
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            if (last && !value.trim()) return;
            // Splits the step at the caret; the rest starts the next one
            // (at the end, the empty row below is already there).
            const rest = value.slice(end);
            change(
                (current) => {
                    const next = [...current];
                    next[row] = {
                        ...stepAt(current, row),
                        text: value.slice(0, start),
                    };
                    if (rest || !last)
                        next.splice(row + 1, 0, { text: rest, photos: [] });
                    return next;
                },
                { row: row + 1, at: 0 },
            );
        } else if (
            event.key === 'Backspace' &&
            row > 0 &&
            start === 0 &&
            end === 0
        ) {
            // Joins the step to the one above.
            event.preventDefault();
            const above = steps[row - 1].text;
            const glue = Boolean(above && value && !/\s$/.test(above));
            const at = above.length + (glue ? 1 : 0);
            if (last && !value) {
                change((current) => current, { row: row - 1, at });
                return;
            }
            change(
                (current) => {
                    const next = [...current];
                    const { photos } = stepAt(current, row);
                    next[row - 1] = {
                        text: `${current[row - 1].text}${glue ? ' ' : ''}${value}`,
                        photos: [...current[row - 1].photos, ...photos],
                    };
                    next.splice(row, 1);
                    return next;
                },
                { row: row - 1, at },
            );
        }
    }

    /** Replaces (or, without `url`, removes) a photo wherever it is now. */
    function replacePhoto(from: string, url?: string) {
        if (!open.current) return;
        editor.onChange((current) =>
            current.map((step) => ({
                ...step,
                photos: step.photos.flatMap((photo) =>
                    photo !== from ? [photo] : url ? [url] : [],
                ),
            })),
        );
    }

    async function addPhotos(event: ChangeEvent<HTMLInputElement>) {
        const files = [...(event.target.files ?? [])];
        // Picking the same file again must still fire.
        event.target.value = '';
        const row = photoStep.current;
        if (!files.length) return;
        let prepared: Blob[];
        try {
            prepared = await Promise.all(files.map(preparePhoto));
        } catch {
            setFailed((count) => count + 1);
            return;
        }
        if (!open.current) return;
        // Shown at once while they upload.
        const previews = prepared.map((file) => URL.createObjectURL(file));
        // On the "Add step" row, the photos start a new step.
        editor.onChange((current) =>
            row < current.length
                ? current.map((step, index) =>
                      index === row
                          ? { ...step, photos: [...step.photos, ...previews] }
                          : step,
                  )
                : [...current, { text: '', photos: previews }],
        );
        setUploading((list) => [...list, ...previews]);
        await Promise.all(
            prepared.map(async (file, index) => {
                const preview = previews[index];
                try {
                    replacePhoto(preview, await uploadPhoto(file));
                } catch {
                    replacePhoto(preview);
                    setFailed((count) => count + 1);
                } finally {
                    setUploading((list) =>
                        list.filter((url) => url !== preview),
                    );
                    URL.revokeObjectURL(preview);
                }
            }),
        );
    }

    return (
        <>
            <ol className="recipe-steps recipe-steps-editing">
                {rows.map((step, row) => {
                    const last = row === steps.length;
                    return (
                        <li
                            key={row}
                            className={`recipe-step${last ? ' recipe-step-new' : ''}`}
                        >
                            <span
                                className="recipe-step-number"
                                aria-hidden="true"
                            >
                                Step {row + 1}
                            </span>
                            <StepPhotos
                                photos={step.photos}
                                step={row + 1}
                                uploading={uploading}
                                onRemove={(url) => replacePhoto(url)}
                                addLabel={
                                    last
                                        ? 'Add a step with a photo'
                                        : `Add a photo to step ${row + 1}`
                                }
                                disabled={editor.disabled}
                                onAdd={() => {
                                    // A guest's photos would have nowhere
                                    // to go: an account first.
                                    if (accountGate?.()) return;
                                    photoStep.current = row;
                                    fileInput.current?.click();
                                }}
                            />
                            <StepField
                                ref={(node) => {
                                    fields.current[row] = node;
                                }}
                                value={step.text}
                                label={last ? 'New step' : `Step ${row + 1}`}
                                placeholder={
                                    last && steps.length
                                        ? 'Add the next step'
                                        : 'Describe this step'
                                }
                                disabled={editor.disabled}
                                onChange={(value) => type(row, value)}
                                onKeyDown={(event) => onKeyDown(row, event)}
                            />
                        </li>
                    );
                })}
            </ol>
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
            {failed > 0 && (
                <ActionToast
                    key={failed}
                    message="Could not add the photo. Please try again."
                    placement="floating"
                    onClose={() => setFailed(0)}
                />
            )}
        </>
    );
}

function StepField({
    ref,
    value,
    label,
    placeholder,
    disabled,
    onChange,
    onKeyDown,
}: {
    ref: (node: HTMLTextAreaElement | null) => void;
    value: string;
    label: string;
    placeholder?: string;
    disabled?: boolean;
    onChange: (value: string) => void;
    onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
    const own = useRef<HTMLTextAreaElement>(null);
    useAutoGrowTextarea(own, true, value);
    return (
        <textarea
            ref={(node) => {
                own.current = node;
                ref(node);
            }}
            className="recipe-step-field"
            aria-label={label}
            placeholder={placeholder}
            rows={1}
            enterKeyHint="next"
            value={value}
            disabled={disabled}
            onFocus={(event) => revealAboveKeyboard(event.currentTarget, 0)}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={onKeyDown}
        />
    );
}
