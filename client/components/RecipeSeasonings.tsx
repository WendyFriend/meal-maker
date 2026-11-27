import {
    forwardRef,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
    type KeyboardEvent,
    type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import type { Seasoning } from '../../shared/types/recipe';
import { useAutoGrowTextarea } from '../hooks/useAutoGrowTextarea';
import { revealAboveKeyboard } from '../utils/revealAboveKeyboard';
import { isPhone } from '../utils/touch';
import {
    COMMON_SEASONINGS,
    savedSeasonings,
    seasoningKey,
    seasoningKind,
    withSeasonings,
    type SeasoningKind,
} from '../utils/seasonings';
import CloseIcon from './CloseIcon';
import './RecipeSeasonings.css';

const SUGGESTION_COUNT = 5;

export type RecipeSeasoningsHandle = {
    /** The list as saved, with a name still in the new row added. */
    settle: () => Seasoning[];
    /** Focuses the new row (within a tap, so the keyboard opens). */
    focusNew: () => void;
};

/**
 * Spices and seasonings, one name per line, lined up with the ingredient
 * names. Editing keeps every metric (each name is the text on an underline;
 * the ✕ column is kept free in view mode), a last row adds one, and common
 * seasonings are a tap away.
 */
const RecipeSeasonings = forwardRef<
    RecipeSeasoningsHandle,
    {
        seasonings: Seasoning[];
        editing: boolean;
        onChange?: (update: (seasonings: Seasoning[]) => Seasoning[]) => void;
        /** The section header's edit pencil, or ✕ / ✓ while editing. */
        headerAction?: ReactNode;
        /** Enters edit mode, rendering it at once (called in flushSync). */
        onStartEditing?: () => void;
        disabled?: boolean;
    }
>(function RecipeSeasonings(
    {
        seasonings,
        editing,
        onChange,
        headerAction,
        onStartEditing,
        disabled = false,
    },
    ref,
) {
    const [newName, setNewName] = useState('');
    // The new row has the keyboard: common seasonings are offered.
    const [typingNew, setTypingNew] = useState(false);
    const listRef = useRef<HTMLOListElement>(null);
    const latest = useRef(seasonings);
    useLayoutEffect(() => {
        latest.current = seasonings;
    }, [seasonings]);
    // Leaving edit mode (✓, ✕ or a tap outside) clears the new row.
    const [wasEditing, setWasEditing] = useState(editing);
    if (wasEditing !== editing) {
        setWasEditing(editing);
        if (!editing) setNewName('');
    }

    function update(next: (current: Seasoning[]) => Seasoning[]) {
        latest.current = next(latest.current);
        onChange?.(next);
    }

    function focusRow(row: number | 'new') {
        listRef.current
            ?.querySelector<HTMLElement>(`[data-row="${row}"]`)
            ?.focus({ preventScroll: true });
    }

    /** The new row's name (or a picked one) becomes a row. */
    function addNew(typed: string) {
        const next = withSeasonings(latest.current, typed);
        flushSync(() => {
            setNewName('');
            if (next.length !== latest.current.length) update(() => next);
        });
    }

    useImperativeHandle(ref, () => ({
        settle() {
            const next = savedSeasonings(
                withSeasonings(latest.current, newName),
            );
            setNewName('');
            return next;
        },
        focusNew() {
            focusRow('new');
        },
    }));

    const typed = seasoningKey(newName);
    const suggestions = COMMON_SEASONINGS.filter(
        (name) =>
            !seasonings.some(
                (item) => seasoningKey(item.name) === seasoningKey(name),
            ) &&
            (!typed || seasoningKey(name).startsWith(typed)),
    ).slice(0, SUGGESTION_COUNT);

    return (
        <section
            className="recipe-seasonings"
            aria-labelledby="recipe-seasonings-heading"
        >
            <div className="meal-section-header">
                <h3 id="recipe-seasonings-heading">Seasonings</h3>
                {headerAction}
            </div>
            <ol className="recipe-seasoning-list" ref={listRef}>
                {seasonings.map((item, index) => (
                    <li key={index} className="recipe-seasoning">
                        <SeasoningIcon kind={seasoningKind(item.name)} />
                        {editing ? (
                            <>
                                <SeasoningName
                                    index={index}
                                    value={item.name}
                                    disabled={disabled}
                                    onChange={(name) =>
                                        update((current) =>
                                            current.map((row, rowIndex) =>
                                                rowIndex === index
                                                    ? { ...row, name }
                                                    : row,
                                            ),
                                        )
                                    }
                                    onKeyDown={(event) => {
                                        if (
                                            event.key !== 'Enter' ||
                                            event.nativeEvent.isComposing
                                        )
                                            return;
                                        // Never a line break; on to the next.
                                        event.preventDefault();
                                        focusRow(
                                            index + 1 < latest.current.length
                                                ? index + 1
                                                : 'new',
                                        );
                                    }}
                                />
                                <button
                                    type="button"
                                    className="recipe-seasoning-remove"
                                    aria-label={`Remove ${item.name.trim() || `seasoning ${index + 1}`}`}
                                    title="Remove"
                                    disabled={disabled}
                                    onClick={() =>
                                        update((current) =>
                                            current.filter(
                                                (_, rowIndex) =>
                                                    rowIndex !== index,
                                            ),
                                        )
                                    }
                                >
                                    <CloseIcon />
                                </button>
                            </>
                        ) : (
                            <span className="recipe-seasoning-name">
                                {item.name}
                            </span>
                        )}
                    </li>
                ))}
                {editing ? (
                    <li className="recipe-seasoning recipe-seasoning-new">
                        <SeasoningIcon kind="add" />
                        <input
                            className="recipe-seasoning-name"
                            data-row="new"
                            type="text"
                            value={newName}
                            placeholder={
                                seasonings.length
                                    ? 'Add seasoning'
                                    : 'Salt, pepper, spices…'
                            }
                            aria-label="Add seasoning"
                            disabled={disabled}
                            autoCapitalize="sentences"
                            enterKeyHint={newName.trim() ? 'next' : 'done'}
                            onFocus={(event) => {
                                setTypingNew(true);
                                // On a phone, glide it up under the header (as
                                // Meal Maker's search) so the common seasonings
                                // and what's typed sit well above the keyboard.
                                const field = event.currentTarget;
                                if (isPhone())
                                    revealAboveKeyboard(field, 0, 'top', {
                                        gentle: true,
                                    });
                                else revealAboveKeyboard(field, 120);
                            }}
                            onBlur={() => setTypingNew(false)}
                            onChange={(event) => {
                                const value = event.target.value;
                                // "salt, pepper": a comma adds what's before it.
                                if (value.includes(',')) addNew(value);
                                else setNewName(value);
                            }}
                            onKeyDown={(event) => {
                                if (
                                    event.key !== 'Enter' ||
                                    event.nativeEvent.isComposing
                                )
                                    return;
                                event.preventDefault();
                                // Adds it and stays here for the next one;
                                // Enter on an empty row is done.
                                if (newName.trim()) addNew(newName);
                                else event.currentTarget.blur();
                            }}
                        />
                    </li>
                ) : (
                    !seasonings.length &&
                    onStartEditing && (
                        // Nothing yet: one quiet line to begin.
                        <li className="recipe-seasoning recipe-seasoning-new">
                            <SeasoningIcon kind="add" />
                            <button
                                type="button"
                                className="recipe-seasoning-start"
                                disabled={disabled}
                                onClick={() => {
                                    flushSync(onStartEditing);
                                    focusRow('new');
                                }}
                            >
                                Salt, pepper, spices…
                            </button>
                        </li>
                    )
                )}
            </ol>
            {editing && typingNew && suggestions.length > 0 && (
                <div
                    className="recipe-seasoning-suggestions"
                    role="group"
                    aria-label="Common seasonings"
                >
                    {suggestions.map((name) => (
                        <button
                            key={name}
                            type="button"
                            disabled={disabled}
                            aria-label={`Add ${name}`}
                            // Keeps the keyboard up for the next one.
                            onPointerDown={(event) => event.preventDefault()}
                            onClick={() => addNew(name)}
                        >
                            <span aria-hidden="true">+</span> {name}
                        </button>
                    ))}
                </div>
            )}
        </section>
    );
});

const ICON_PATHS: Record<SeasoningKind | 'add', string> = {
    // A shaker: cap with holes over a rounded body.
    shaker: 'M8.5 4h7l1.5 4.5H7L8.5 4Zm-1.5 4.5h10V18a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V8.5ZM10.5 6.2h.01M13.5 6.2h.01',
    // A leaf with its midrib.
    herb: 'M5.5 18.5C5.5 10.5 11 5 19 5c0 8-5.5 13.5-13.5 13.5Zm0 0L13 11',
    // A spice jar: lid, body and label.
    spice: 'M8 3.5h8v3H8v-3Zm-1 3h10l1 2.5v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-9l1-2.5ZM9.5 13h5',
    add: 'M12 7v10M7 12h10',
};

/**
 * The picture column of an ingredient row, kept for seasonings: a small soft
 * tile with a line drawing, so the names line up and the list reads as one.
 */
function SeasoningIcon({ kind }: { kind: SeasoningKind | 'add' }) {
    return (
        <span
            className={`recipe-seasoning-icon recipe-seasoning-icon-${kind}`}
            aria-hidden="true"
        >
            <svg viewBox="0 0 24 24" fill="none">
                <path d={ICON_PATHS[kind]} />
            </svg>
        </span>
    );
}

/** A name that wraps like the view text, on an underline. */
function SeasoningName({
    index,
    value,
    disabled,
    onChange,
    onKeyDown,
}: {
    index: number;
    value: string;
    disabled: boolean;
    onChange: (value: string) => void;
    onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
    const ref = useRef<HTMLTextAreaElement>(null);
    useAutoGrowTextarea(ref, true, value);
    return (
        <textarea
            ref={ref}
            className="recipe-seasoning-name"
            data-row={index}
            rows={1}
            value={value}
            aria-label={`Seasoning ${index + 1}`}
            disabled={disabled}
            enterKeyHint="next"
            onFocus={(event) => revealAboveKeyboard(event.currentTarget, 96)}
            onChange={(event) =>
                onChange(event.target.value.replace(/\n/g, ' '))
            }
            onKeyDown={onKeyDown}
        />
    );
}

export default RecipeSeasonings;
