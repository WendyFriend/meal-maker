import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import './CollectionContextMenu.css';

type MenuAction = { label: string; icon: ReactNode; onSelect: () => void };

/**
 * Fingers on the screen. A touch hold opens a menu while its finger is
 * still down, and the system's own long press (Android's can land just
 * after ours) may then move focus or nudge the page: none of that is the
 * person leaving the menu, so blur, scroll and resize only close it once
 * the finger has lifted. A tap outside still closes it.
 */
let touches = 0;
if (typeof document !== 'undefined') {
    const count = (event: TouchEvent) => {
        touches = event.touches.length;
    };
    document.addEventListener('touchstart', count, true);
    document.addEventListener('touchend', count, true);
    document.addEventListener('touchcancel', count, true);
}

export default function CollectionContextMenu({
    name,
    x,
    y,
    trigger,
    onEdit,
    leadingActions = [],
    actions = [],
    onDelete,
    onClose,
    canDelete = true,
}: {
    name: string;
    x: number;
    y: number;
    trigger: HTMLElement | null;
    onEdit?: () => void;
    /** Items before Edit (a list's most common action). */
    leadingActions?: MenuAction[];
    /** Extra items above Delete; `icon` is the inner content of a 24px SVG. */
    actions?: MenuAction[];
    onDelete: () => void;
    onClose: () => void;
    canDelete?: boolean;
}) {
    const menuRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        menuRef.current
            ?.querySelector<HTMLButtonElement>('[role="menuitem"]')
            ?.focus({ preventScroll: true });
    }, [name, x, y]);

    useEffect(() => {
        function closeOnOutsidePointer(event: PointerEvent) {
            if (!menuRef.current?.contains(event.target as Node)) onClose();
        }
        function closeOnEscape(event: KeyboardEvent) {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            onClose();
            trigger?.focus({ preventScroll: true });
        }
        function closeMenu() {
            if (!touches) onClose();
        }
        document.addEventListener('pointerdown', closeOnOutsidePointer);
        document.addEventListener('keydown', closeOnEscape);
        window.addEventListener('scroll', closeMenu, true);
        window.addEventListener('resize', closeMenu);
        return () => {
            document.removeEventListener('pointerdown', closeOnOutsidePointer);
            document.removeEventListener('keydown', closeOnEscape);
            window.removeEventListener('scroll', closeMenu, true);
            window.removeEventListener('resize', closeMenu);
        };
    }, [onClose, trigger]);

    const item = (action: MenuAction) => (
        <button
            key={action.label}
            type="button"
            role="menuitem"
            onClick={() => {
                onClose();
                action.onSelect();
            }}
        >
            {action.label}
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                {action.icon}
            </svg>
        </button>
    );
    const hasItems =
        Boolean(onEdit) || leadingActions.length + actions.length > 0;

    return createPortal(
        <div
            ref={menuRef}
            className="collection-context-menu"
            role="menu"
            aria-label={`${name} actions`}
            style={{ left: x, top: y }}
            onKeyDown={(event) => {
                if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')
                    return;
                event.preventDefault();
                const items = Array.from(
                    event.currentTarget.querySelectorAll<HTMLButtonElement>(
                        '[role="menuitem"]',
                    ),
                );
                const current = items.indexOf(
                    document.activeElement as HTMLButtonElement,
                );
                const next =
                    (current +
                        (event.key === 'ArrowDown' ? 1 : -1) +
                        items.length) %
                    items.length;
                items[next]?.focus({ preventScroll: true });
            }}
            onBlur={(event) => {
                // Focus moved on to something else (Tab); not focus the
                // browser cleared, nor any while the opening finger is down.
                const next = event.relatedTarget;
                if (next && !event.currentTarget.contains(next) && !touches)
                    onClose();
            }}
        >
            {leadingActions.map(item)}
            {onEdit && (
                <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                        onClose();
                        onEdit();
                    }}
                >
                    Edit
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M4 20h4l11-11a2.1 2.1 0 0 0-4-4L4 16v4Z" />
                        <path d="m13.7 6.3 4 4" />
                    </svg>
                </button>
            )}
            {actions.map(item)}
            {canDelete && (
                <>
                    {hasItems && (
                        <div
                            className="collection-context-separator"
                            role="separator"
                        />
                    )}
                    <button
                        type="button"
                        role="menuitem"
                        className="collection-context-delete"
                        onClick={() => {
                            onClose();
                            onDelete();
                        }}
                    >
                        Delete
                        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v6m4-6v6" />
                        </svg>
                    </button>
                </>
            )}
        </div>,
        document.body,
    );
}
