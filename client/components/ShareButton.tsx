import { useState } from 'react';
import { shareLink, type ShareTarget } from '../services/shareService';
import { isTouchScreen } from '../utils/touch';
import ActionToast from './ActionToast';
import { successToastColors } from './actionToastColors';
import './ShareButton.css';

/** iOS's share symbol: a box with an arrow leaving it. */
function ShareIcon() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3.5v11M8 7.5l4-4 4 4" />
            <path d="M8.5 10.5H7a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1.5" />
        </svg>
    );
}

/**
 * Shares a link anyone can open, no account needed (a recipe, or a day of
 * My Diary). On a phone the system share sheet opens inside the tap; elsewhere
 * the link is copied, with a "Link copied." toast.
 */
export default function ShareButton({
    target,
    title,
    label,
    className = '',
    disabled = false,
}: {
    target: ShareTarget;
    /** The shared thing's name, for the share sheet. */
    title: string;
    /** The button's accessible name, e.g. "Share recipe". */
    label: string;
    className?: string;
    disabled?: boolean;
}) {
    const [toast, setToast] = useState<{ key: number; message: string }>();
    const say = (message: string) =>
        setToast((current) => ({ key: (current?.key ?? 0) + 1, message }));

    function share() {
        let link: ReturnType<typeof shareLink>;
        try {
            link = shareLink(target);
        } catch {
            say('Could not make a link. Please try again.');
            return;
        }
        // Started before anything is awaited, inside the tap.
        const shown =
            isTouchScreen() && navigator.share
                ? navigator.share({ title, url: link.url }).then(
                      () => undefined,
                      (error: unknown) => {
                          // Closing the share sheet is not a failure.
                          if (
                              !(error instanceof DOMException) ||
                              error.name !== 'AbortError'
                          )
                              throw error;
                      },
                  )
                : navigator.clipboard
                      .writeText(link.url)
                      .then(() => say('Link copied.'));
        Promise.all([link.saved, shown]).catch(() =>
            say('Could not share the link. Please try again.'),
        );
    }

    return (
        <>
            <button
                type="button"
                className={`share-button ${className}`.trim()}
                aria-label={label}
                title={label}
                disabled={disabled}
                onClick={share}
            >
                <ShareIcon />
            </button>
            {toast && (
                <ActionToast
                    key={toast.key}
                    message={toast.message}
                    placement="floating"
                    colors={successToastColors}
                    onClose={() => setToast(undefined)}
                />
            )}
        </>
    );
}
