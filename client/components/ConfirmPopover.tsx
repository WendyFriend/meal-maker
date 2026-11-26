import type { ComponentProps, ReactNode } from 'react';
import Popover from './Popover';
import './ConfirmPopover.css';

/**
 * A destructive action confirmed in place, anchored to its trigger: one red
 * button, and a tap anywhere else keeps things as they are.
 */
export default function ConfirmPopover({
    action,
    actionLabel,
    message,
    onConfirm,
    panelClassName = '',
    width = 220,
    ...popover
}: Omit<ComponentProps<typeof Popover>, 'children'> & {
    /** The button's text, e.g. "Remove Photo". */
    action: string;
    /** Its accessible name, when the text alone is not enough. */
    actionLabel?: string;
    /** What will happen, when the action's name doesn't say it all. */
    message?: ReactNode;
    onConfirm: () => void;
}) {
    return (
        <Popover
            {...popover}
            panelClassName={`confirm-popover ${panelClassName}`.trim()}
            width={width}
        >
            {(close) => (
                <>
                    {message && <p>{message}</p>}
                    <button
                        type="button"
                        className="confirm-popover-button"
                        aria-label={actionLabel}
                        onClick={() => {
                            close();
                            onConfirm();
                        }}
                    >
                        {action}
                    </button>
                </>
            )}
        </Popover>
    );
}
