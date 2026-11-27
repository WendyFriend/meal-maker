/**
 * Room kept below a field for the start of its suggestions list: about two
 * and a half rows, so the third shows it scrolls. The list itself is capped
 * to the room left above the keyboard (`--suggestions-room`), so the page
 * moves as little as it can.
 */
const ROOM_BELOW = 112;
const MARGIN = 12;
/** How long to follow the on-screen keyboard as it slides in. */
const FOLLOW_MS = 700;
/**
 * Grace before giving the keyboard's scroll room back, so moving from one
 * field to the next does not start a release.
 */
const RELEASE_MS = 60;
/**
 * Every move eases in frame by frame with this time constant (ms), so the
 * page glides with the keyboard as one motion instead of jumping. A browser
 * smooth scroll would be cut short by iOS when the keyboard opens, and the
 * correction after it jumped; easing re-aims every frame instead.
 */
const EASE_MS = 90;
/** Longest an eased move keeps chasing a moving target. */
const EASE_LIMIT_MS = 1600;
/**
 * A field already this close under the header stays put when aligning to the
 * top: about one row, so adding ingredients one after another doesn't nudge
 * the page each time.
 */
const TOP_SLACK = 64;
/**
 * Room kept above a field aligned to the top: about two rows (the
 * ingredients before it, or the lines above a search), so it keeps its
 * context instead of sitting hard under the header.
 */
const TOP_CONTEXT = 144;
/**
 * A gentle move (`gentle: true`) eases in over this long instead of setting
 * off at full speed, and settles more slowly: for a field revealed as an
 * editor opens, where the whole page glides up.
 */
const GENTLE_START_MS = 280;
const GENTLE_EASE_MS = 150;
let pendingRelease: ReturnType<typeof setTimeout> | undefined;
let stopListening: (() => void) | undefined;

function scrollParent(element: HTMLElement): HTMLElement {
    for (let node = element.parentElement; node; node = node.parentElement) {
        const { overflowY } = getComputedStyle(node);
        if (
            (overflowY === 'auto' || overflowY === 'scroll') &&
            node.scrollHeight > node.clientHeight
        )
            return node;
    }
    // A page too short to scroll yet still scrolls in the app's page area
    // once the keyboard's room is added.
    return (
        element.closest<HTMLElement>('.page-transition') ??
        (document.scrollingElement as HTMLElement) ??
        document.body
    );
}

function keyboardInset() {
    return (
        parseFloat(
            document.documentElement.style.getPropertyValue('--keyboard-inset'),
        ) || 0
    );
}

function setKeyboardInset(px: number) {
    document.documentElement.style.setProperty(
        '--keyboard-inset',
        `${Math.max(0, Math.round(px))}px`,
    );
}

/** Height of the on-screen keyboard (0 when it is down). */
function keyboardHeight() {
    const viewport = window.visualViewport;
    return viewport
        ? Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height)
        : 0;
}

/**
 * Room the page is scrolled into right now: the part of the keyboard's
 * scroll room above the bottom of the view. Taking that away would pull the
 * page down.
 */
function roomInUse(scroller: HTMLElement) {
    if (!scroller.isConnected || scroller.scrollTop <= 0) return 0;
    const content = scroller.scrollHeight - keyboardInset();
    return Math.ceil(scroller.scrollTop + scroller.clientHeight - content);
}

/**
 * Gives the keyboard's scroll room back without moving the page. Closing the
 * keyboard never scrolls (as in iOS Notes or Messages): room the page is
 * scrolled into stays, and goes as the person scrolls back up (or another
 * page resets the scroll), so typing, tapping out and tapping the next field
 * doesn't bounce the page down and up.
 */
function releaseKeyboardInset(scroller: HTMLElement) {
    stopRelease();
    const shrink = () => {
        const target = Math.max(0, keyboardHeight(), roomInUse(scroller));
        if (target < keyboardInset()) setKeyboardInset(target);
        if (keyboardInset() <= 0) stopRelease();
    };
    window.visualViewport?.addEventListener('resize', shrink);
    scroller.addEventListener('scroll', shrink, { passive: true });
    stopListening = () => {
        window.visualViewport?.removeEventListener('resize', shrink);
        scroller.removeEventListener('scroll', shrink);
    };
    shrink();
}

function stopRelease() {
    stopListening?.();
    stopListening = undefined;
}

/**
 * Keeps a focused field, and the start of its suggestions, above the
 * on-screen keyboard. iOS overlays the keyboard without resizing the page,
 * so this also adds the keyboard's height as temporary scroll room
 * (`--keyboard-inset`). The room only grows while fields are being edited
 * (the keyboard changing height, e.g. text to number pad, never pulls the
 * page), and after the last field loses focus only the room the page isn't
 * scrolled into goes, so nothing moves.
 *
 * `align: 'top'` instead eases the field up near the top of the visible
 * area, about two rows below it (e.g. Meal Maker's search, so the chips under
 * it stay in view, and the line above it gives context).
 */
export function revealAboveKeyboard(
    field: HTMLElement,
    roomBelow = ROOM_BELOW,
    align: 'nearest' | 'top' = 'nearest',
    { gentle = false }: { gentle?: boolean } = {},
) {
    clearTimeout(pendingRelease);
    stopRelease();
    const viewport = window.visualViewport;
    const started = performance.now();
    const reducedMotion =
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ??
        false;
    let frame = 0;
    let lastStep = 0;
    let settled = false;
    /**
     * Scroll room kept for a move to the top. The keyboard's own room only
     * arrives as it slides in, so without this the move would stop short.
     */
    let reserved = 0;
    /** Decided on the first frame: a field near the top is left there. */
    let stayPut: boolean | undefined;
    let scroller: HTMLElement | undefined;

    /** Scrolls toward the field once; returns false when focus has left. */
    const reveal = () => {
        if (document.activeElement !== field) return false;
        const visibleTop = viewport?.offsetTop ?? 0;
        const visibleBottom = viewport
            ? viewport.offsetTop + viewport.height
            : window.innerHeight;
        const keyboard = window.innerHeight - visibleBottom;
        scroller ??= scrollParent(field);
        const scrollerTop =
            scroller === document.scrollingElement
                ? 0
                : scroller.getBoundingClientRect().top;
        const top = Math.max(visibleTop, scrollerTop) + MARGIN;
        const target = align === 'top' ? top + TOP_CONTEXT : top;
        const rect = field.getBoundingClientRect();
        stayPut ??=
            align === 'top' &&
            Math.abs(rect.top - target) <= TOP_SLACK &&
            rect.bottom + ROOM_BELOW <= visibleBottom;
        // Show the field and its first suggestions, but never push the
        // field itself out of the top.
        const distance = stayPut
            ? 0
            : align === 'top'
              ? rect.top - target
              : rect.top < top
                ? rect.top - top
                : Math.max(
                      0,
                      Math.min(
                          rect.bottom + roomBelow - (visibleBottom - MARGIN),
                          rect.top - top,
                      ),
                  );
        if (align === 'top' && distance > 0 && !reserved) {
            // Room the page lacks to scroll that far: a short page (a new
            // recipe) can't scroll at all without it.
            // scrollHeight never reports less than the visible height, so
            // with room added for a moment it shows where the content ends.
            const before = keyboardInset();
            setKeyboardInset(
                Math.max(before, scroller.clientHeight + distance),
            );
            const contentHeight = scroller.scrollHeight - keyboardInset();
            setKeyboardInset(before);
            const canScroll = contentHeight - scroller.clientHeight;
            reserved =
                Math.max(distance, scroller.scrollTop + distance - canScroll) +
                MARGIN;
        }
        // Grow only: shrinking under a scrolled page would snap it.
        setKeyboardInset(Math.max(keyboardInset(), keyboard, reserved));
        document.documentElement.style.setProperty(
            '--suggestions-room',
            `${Math.max(0, Math.round(visibleBottom - MARGIN - rect.bottom))}px`,
        );

        settled = Math.abs(distance) <= 1;
        if (settled) return true;
        if (reducedMotion) {
            scroller.scrollBy?.({ top: distance });
            return true;
        }
        const now = performance.now();
        const elapsed = lastStep ? Math.min(48, now - lastStep) : 16;
        lastStep = now;
        // A gentle move starts slowly (smoothstep), then eases out.
        const ramp = gentle
            ? Math.min(1, (now - started) / GENTLE_START_MS)
            : 1;
        const step =
            distance *
            (1 - Math.exp(-elapsed / (gentle ? GENTLE_EASE_MS : EASE_MS))) *
            ramp *
            ramp *
            (3 - 2 * ramp);
        scroller.scrollBy?.({
            top: Math.abs(step) < 1 ? Math.sign(distance) : Math.round(step),
        });
        return true;
    };

    const follow = () => {
        frame = 0;
        if (!reveal()) return stop();
        const elapsed = performance.now() - started;
        if (elapsed < FOLLOW_MS || (!settled && elapsed < EASE_LIMIT_MS))
            frame = requestAnimationFrame(follow);
    };

    // Moves happen once per frame; a keyboard resize wakes the loop.
    const wake = () => {
        if (!frame) frame = requestAnimationFrame(follow);
    };

    function stop() {
        cancelAnimationFrame(frame);
        viewport?.removeEventListener('resize', wake);
        field.removeEventListener('blur', stop);
        clearTimeout(pendingRelease);
        const from = scroller ?? scrollParent(field);
        pendingRelease = setTimeout(
            () => releaseKeyboardInset(from),
            RELEASE_MS,
        );
    }

    viewport?.addEventListener('resize', wake);
    field.addEventListener('blur', stop);
    wake();
    return stop;
}

/**
 * Drops the keyboard's scroll room at once, for a page change: room kept for
 * one page must not leave blank space under (or scroll) the next.
 */
export function resetKeyboardRoom() {
    clearTimeout(pendingRelease);
    stopRelease();
    setKeyboardInset(0);
}

/**
 * Blurs the focused text field before it is removed (an edit ending with ✓
 * or ✕). Tapping a button on iOS leaves the field focused, and Safari resets
 * the page's scroll to the top when a focused field is taken out from under
 * the keyboard; blurring first lets the keyboard close with the page in
 * place. Call it after the field's own commit is turned off, since its blur
 * handler still runs.
 */
export function dismissKeyboard() {
    const field = document.activeElement;
    if (field instanceof HTMLElement && field.matches('input, textarea'))
        field.blur();
}
