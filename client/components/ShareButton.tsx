import { useEffect, useRef, useState } from 'react';
import { shareLink, type ShareTarget } from '../services/shareService';
import { qrCodeDataUrl } from '../utils/qrCode';
import { isTouchScreen } from '../utils/touch';
import ActionToast from './ActionToast';
import Popover from './Popover';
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

/** A link's chain, for "Copy link" where nothing opens a share sheet. */
function LinkIcon() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" />
            <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" />
        </svg>
    );
}

function CopiedIcon() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
    );
}

/** A QR code's three finder squares and a few modules. */
function QrIcon() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="4" y="4" width="6" height="6" rx="1" />
            <rect x="14" y="4" width="6" height="6" rx="1" />
            <rect x="4" y="14" width="6" height="6" rx="1" />
            <path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 19v1M19 14h1" />
        </svg>
    );
}

/** How long "Link copied" shows before the menu closes. */
const COPIED_MS = 1500;
const MENU_WIDTH = 320;
/** Under the button, its right edge lined up with the button's. */
const UNDER_BUTTON_END = {
    x: (trigger: HTMLElement) =>
        trigger.getBoundingClientRect().right - MENU_WIDTH / 2,
};

/**
 * Shares a link anyone can open, no account needed (a recipe, or a day of
 * My Diary). On a phone the system share sheet opens inside the tap.
 * Elsewhere, as on Airbnb, Share opens a small menu: Copy link (which
 * turns into a ✓ "Link copied" before the menu closes) and QR code
 * (to open it on a phone: the code appears in the menu).
 */
export default function ShareButton({
    target,
    title,
    label,
    className = '',
    text,
    disabled = false,
}: {
    target: ShareTarget;
    /** The shared thing's name, for the share sheet. */
    title: string;
    /** The button's accessible name, e.g. "Share recipe". */
    label: string;
    className?: string;
    /** A visible word beside the icon, as Airbnb's "Share" on wide pages. */
    text?: string;
    disabled?: boolean;
}) {
    const [toast, setToast] = useState<{ key: number; message: string }>();
    const say = (message: string) =>
        setToast((current) => ({ key: (current?.key ?? 0) + 1, message }));
    const [copied, setCopied] = useState(false);
    /** The link's QR code (a data URL), while shown. */
    const [qr, setQr] = useState<string>();
    const closeMenu = useRef<() => void>(undefined);
    useEffect(() => {
        if (!copied) return;
        const timer = window.setTimeout(() => {
            // Left open while its QR code is shown.
            if (!qr) closeMenu.current?.();
            setCopied(false);
        }, COPIED_MS);
        return () => window.clearTimeout(timer);
    }, [copied, qr]);

    /** Makes (or reuses) the link, reporting a failed save. */
    function link(shown: (url: string) => Promise<unknown>) {
        let made: ReturnType<typeof shareLink>;
        try {
            made = shareLink(target);
        } catch {
            say('Could not make a link. Please try again.');
            return;
        }
        // Started before anything is awaited, inside the tap.
        Promise.all([made.saved, shown(made.url)]).catch(() =>
            say('Could not share the link. Please try again.'),
        );
    }

    const content = (
        <>
            <ShareIcon />
            {text && (
                <span className="share-button-text" aria-hidden="true">
                    {text}
                </span>
            )}
        </>
    );
    const toastElement = toast && (
        <ActionToast
            key={toast.key}
            message={toast.message}
            placement="floating"
            colors={successToastColors}
            onClose={() => setToast(undefined)}
        />
    );

    if (isTouchScreen() && navigator.share)
        return (
            <>
                <button
                    type="button"
                    className={`share-button ${className}`.trim()}
                    aria-label={label}
                    title={label}
                    disabled={disabled}
                    onClick={() =>
                        link((url) =>
                            navigator
                                .share({ title, url })
                                .catch((error: unknown) => {
                                    // Closing the share sheet is not a failure.
                                    if (
                                        !(error instanceof DOMException) ||
                                        error.name !== 'AbortError'
                                    )
                                        throw error;
                                }),
                        )
                    }
                >
                    {content}
                </button>
                {toastElement}
            </>
        );

    return (
        <>
            <Popover
                trigger={content}
                triggerClassName={`share-button ${className}`.trim()}
                triggerLabel={label}
                triggerTitle={label}
                triggerDisabled={disabled}
                label={label}
                panelClassName="share-menu"
                width={MENU_WIDTH}
                maxHeight={480}
                placement={UNDER_BUTTON_END}
            >
                {(close) => {
                    closeMenu.current = close;
                    return (
                        <>
                            <p className="share-menu-title">{label}</p>
                            <div className="share-menu-options">
                                <button
                                    type="button"
                                    className="share-menu-option"
                                    data-copied={copied || undefined}
                                    onClick={() =>
                                        link((url) =>
                                            navigator.clipboard
                                                .writeText(url)
                                                .then(() => setCopied(true)),
                                        )
                                    }
                                >
                                    {copied ? <CopiedIcon /> : <LinkIcon />}
                                    <span>
                                        {copied ? 'Link copied' : 'Copy link'}
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    className="share-menu-option"
                                    aria-pressed={Boolean(qr)}
                                    onClick={() =>
                                        qr
                                            ? setQr(undefined)
                                            : link((url) =>
                                                  qrCodeDataUrl(url).then(
                                                      setQr,
                                                  ),
                                              )
                                    }
                                >
                                    <QrIcon />
                                    <span>QR code</span>
                                </button>
                            </div>
                            {qr && (
                                <figure className="share-menu-qr">
                                    <img
                                        src={qr}
                                        alt={`QR code for the link to ${title}`}
                                    />
                                    <figcaption>
                                        Scan with your phone’s camera to open it
                                        there.
                                    </figcaption>
                                </figure>
                            )}
                        </>
                    );
                }}
            </Popover>
            {toastElement}
        </>
    );
}
