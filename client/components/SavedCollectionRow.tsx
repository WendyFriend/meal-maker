import {
    useRef,
    type AnimationEvent,
    type CSSProperties,
    type MouseEvent,
    type PointerEvent,
    type ReactNode,
    type Ref,
} from 'react';
import { SelectionIndicator } from './CollectionSelection';

/**
 * One row of My Foods or My Recipes: a picture, the name and an
 * optional detail line, then a chevron (or the selection check). Long press
 * selects, and right-click or the menu key opens the row's menu. `action`
 * (e.g. Add to My Diary) replaces the chevron beside the row. While selecting,
 * the check takes the chevron's or action's place, so nothing reflows.
 * With `href` (computers) the row is a real link opening in a new tab, as
 * Airbnb's cards: blockers never stop a link, as they can `window.open`.
 */
export default function SavedCollectionRow({
    rowRef,
    className = '',
    style,
    onAnimationEnd,
    id,
    name,
    detail,
    media,
    action,
    selecting,
    selected,
    disabled,
    onPressStart,
    onPressMove,
    onPressEnd,
    onActivate,
    onKeyActivate,
    onMenu,
    onQuickSelect,
    href,
}: {
    rowRef?: Ref<HTMLDivElement>;
    className?: string;
    style?: CSSProperties;
    onAnimationEnd?: (event: AnimationEvent<HTMLDivElement>) => void;
    id?: string;
    name: string;
    detail?: ReactNode;
    media: ReactNode;
    action?: ReactNode;
    selecting: boolean;
    selected: boolean;
    disabled?: boolean;
    onPressStart: (event: PointerEvent<HTMLElement>) => void;
    onPressMove: (event: PointerEvent<HTMLElement>) => void;
    onPressEnd: () => void;
    /** A link's click: call `preventDefault` unless it should open. */
    onActivate: (event: MouseEvent<HTMLElement>) => void;
    /** Enter or Space, so a keyboard press is never mistaken for a hold. */
    onKeyActivate: () => void;
    onMenu: (trigger: HTMLElement, x: number, y: number) => void;
    /**
     * Shows a check to start selecting from this row (a card's hover check,
     * as Google Photos'); while selecting, the usual check is shown.
     */
    onQuickSelect?: () => void;
    /** The page's address: the row is a link opening it in a new tab. */
    href?: string;
}) {
    const lastPointerType = useRef<string | null>(null);
    const hasAction = Boolean(action);
    const link = href !== undefined && !disabled;
    const Row = link ? 'a' : 'button';

    return (
        <div
            ref={rowRef}
            className={`saved-collection-row-wrapper${hasAction ? ' saved-collection-row-wrapper-with-action' : ''}${selected ? ' saved-collection-row-wrapper-selected' : ''} ${className}`.trimEnd()}
            style={style}
            onAnimationEnd={onAnimationEnd}
            onPointerDownCapture={(event) => {
                lastPointerType.current = event.pointerType;
            }}
            onContextMenu={(event) => {
                event.preventDefault();
                // Touch long press selects instead.
                if (lastPointerType.current === 'touch') return;
                const trigger = event.currentTarget.querySelector<HTMLElement>(
                    '.saved-collection-row',
                );
                if (trigger) onMenu(trigger, event.clientX, event.clientY);
            }}
        >
            <Row
                {...(link
                    ? {
                          href,
                          target: '_blank',
                          rel: 'noopener',
                          // A slight move mid-click would drag the link.
                          draggable: false,
                          role: selecting ? 'button' : undefined,
                      }
                    : { type: 'button' as const, disabled })}
                className="saved-collection-row"
                id={id}
                aria-pressed={selecting ? selected : undefined}
                aria-label={
                    selecting
                        ? `${selected ? 'Deselect' : 'Select'} ${name}`
                        : undefined
                }
                onPointerDown={onPressStart}
                onPointerMove={onPressMove}
                onPointerUp={onPressEnd}
                onPointerCancel={onPressEnd}
                onPointerLeave={onPressEnd}
                onKeyDown={(event) => {
                    if (
                        event.key === 'ContextMenu' ||
                        (event.shiftKey && event.key === 'F10')
                    ) {
                        event.preventDefault();
                        const rect =
                            event.currentTarget.getBoundingClientRect();
                        onMenu(
                            event.currentTarget,
                            rect.left + 20,
                            rect.bottom - 8,
                        );
                        return;
                    }
                    if (event.key === 'Enter' || event.key === ' ')
                        onKeyActivate();
                }}
                onClick={onActivate}
            >
                {media}
                <span className="saved-collection-row-info">
                    <strong>{name}</strong>
                    {detail}
                </span>
                {!hasAction &&
                    (selecting ? (
                        <SelectionIndicator selected={selected} />
                    ) : (
                        <svg
                            className="saved-collection-row-chevron"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <path d="m9 6 6 6-6 6" />
                        </svg>
                    ))}
            </Row>
            {onQuickSelect && !selecting && !disabled && (
                <button
                    type="button"
                    className="saved-collection-row-quick-select"
                    aria-label={`Select ${name}`}
                    title="Select"
                    onClick={onQuickSelect}
                >
                    <SelectionIndicator selected={false} />
                </button>
            )}
            {hasAction &&
                (selecting ? (
                    // The row button stays the keyboard target; a tap on the
                    // check toggles the row too.
                    <div
                        className="saved-collection-row-action"
                        aria-hidden="true"
                        onClick={disabled ? undefined : onActivate}
                    >
                        <SelectionIndicator selected={selected} />
                    </div>
                ) : (
                    <div className="saved-collection-row-action">{action}</div>
                ))}
        </div>
    );
}
