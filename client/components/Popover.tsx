import {
    useCallback,
    useEffect,
    useId,
    useRef,
    type ReactNode,
    type RefObject,
} from 'react';
import { positionPopover } from '../utils/positionPopover';
import './Popover.css';

/**
 * A small panel anchored to its trigger. It uses the native `popover="auto"`
 * light dismiss, so tapping anywhere else or pressing Escape closes it.
 */
export default function Popover({
    trigger,
    triggerClassName,
    triggerLabel,
    triggerTitle,
    triggerRef,
    triggerDisabled,
    label,
    panelClassName,
    width = 300,
    maxHeight = 280,
    openOnHover = false,
    placement,
    children,
}: {
    trigger: ReactNode;
    triggerClassName?: string;
    /** Only when the trigger has no visible text of its own. */
    triggerLabel?: string;
    /** Tooltip, for icon-only triggers. */
    triggerTitle?: string;
    triggerRef?: RefObject<HTMLButtonElement | null>;
    triggerDisabled?: boolean;
    /** Accessible name of the panel. */
    label: string;
    panelClassName?: string;
    width?: number;
    maxHeight?: number;
    /**
     * With a mouse, opens while the pointer rests on the trigger (or the
     * panel) and closes as it leaves; a click keeps it open.
     */
    openOnHover?: boolean;
    /** Where the panel goes: above first, and centred on an x of the trigger's. */
    placement?: {
        above?: boolean;
        x?: (trigger: HTMLElement) => number;
    };
    /** Pass a function to get a `close` callback, e.g. for menu items. */
    children: ReactNode | ((close: () => void) => ReactNode);
}) {
    const id = useId();
    const ownTriggerRef = useRef<HTMLButtonElement | null>(null);
    const anchorRef = triggerRef ?? ownTriggerRef;
    const popoverRef = useRef<HTMLDivElement>(null);
    const position = useCallback(() => {
        const panel = popoverRef.current;
        const trigger = document.querySelector<HTMLElement>(
            `[popovertarget="${CSS.escape(id)}"]`,
        );
        if (panel && trigger && panel.matches(':popover-open')) {
            positionPopover(panel, trigger, {
                width,
                maxHeight,
                gap: 8,
                preferAbove: placement?.above,
                anchorX: placement?.x?.(trigger),
            });
            panel.style.visibility = 'visible';
        }
    }, [id, width, maxHeight, placement]);

    useEffect(() => {
        window.addEventListener('resize', position);
        window.addEventListener('scroll', position, true);
        return () => {
            window.removeEventListener('resize', position);
            window.removeEventListener('scroll', position, true);
        };
    }, [position]);

    const close = useCallback(() => {
        const panel = document.getElementById(id);
        if (panel?.matches(':popover-open')) panel.hidePopover();
    }, [id]);

    // Hover: a short rest opens it, and leaving trigger and panel closes
    // it after a moment, so the pointer can cross the gap between them.
    const hoverTimer = useRef<number | undefined>(undefined);
    const openedByHover = useRef(false);
    useEffect(() => () => window.clearTimeout(hoverTimer.current), []);
    const hover = (open: boolean) => (event: { pointerType: string }) => {
        if (!openOnHover || event.pointerType !== 'mouse') return;
        window.clearTimeout(hoverTimer.current);
        hoverTimer.current = window.setTimeout(
            () => {
                const panel = popoverRef.current;
                if (!panel) return;
                const shown = panel.matches(':popover-open');
                if (open && !shown) {
                    openedByHover.current = true;
                    panel.showPopover();
                } else if (!open && shown && openedByHover.current)
                    panel.hidePopover();
            },
            open ? 120 : 180,
        );
    };
    const hoverProps = openOnHover
        ? { onPointerEnter: hover(true), onPointerLeave: hover(false) }
        : {};

    return (
        <>
            <button
                ref={anchorRef}
                type="button"
                className={triggerClassName}
                popoverTarget={id}
                aria-label={triggerLabel}
                title={triggerTitle}
                disabled={triggerDisabled}
                {...hoverProps}
                onClick={(event) => {
                    // A click on a panel hover opened keeps it open.
                    if (!openedByHover.current) return;
                    openedByHover.current = false;
                    if (popoverRef.current?.matches(':popover-open'))
                        event.preventDefault();
                }}
            >
                {trigger}
            </button>
            <div
                ref={popoverRef}
                id={id}
                popover="auto"
                role="dialog"
                aria-label={label}
                className={`popover-panel${panelClassName ? ` ${panelClassName}` : ''}`}
                onBeforeToggle={(event) => {
                    // Native toggle events are queued: don't paint the panel
                    // at its default position while waiting for placement.
                    event.currentTarget.style.visibility = 'hidden';
                }}
                onToggle={(event) => {
                    if (event.newState === 'closed')
                        openedByHover.current = false;
                    position();
                }}
                {...hoverProps}
            >
                {typeof children === 'function' ? children(close) : children}
            </div>
        </>
    );
}
