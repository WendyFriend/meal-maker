import { MOTION } from './motion';
import { resetKeyboardRoom } from './revealAboveKeyboard';

/** The one scroller every page shares (App's `.page-transition`). */
export const PAGE_SCROLLER = '.page-transition';

export function pageScroller() {
    return document.querySelector<HTMLElement>(PAGE_SCROLLER);
}

/** How long the move to the tabs takes. */
const MOVE_MS = MOTION.screen;
/** How long the tabs are held there while a closing keyboard settles. */
const HOLD_MS = 700;

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * Shows a newly chosen tab's content (Recipe Detail, Create Recipe): the
 * page glides so the tab bar sits just under the header, the content right
 * below it, with no keyboard room kept. Panels get at least the room left
 * under the tabs (`--detail-panel-min`), so a short tab (no steps yet)
 * still lets them reach the top. Outside the page scroller (in a sheet)
 * nothing moves.
 */
export function scrollToTabs(tablist: HTMLElement | null) {
    const scroller = tablist?.closest<HTMLElement>(PAGE_SCROLLER);
    if (!tablist || !scroller) return;
    resetKeyboardRoom();
    const page = tablist.parentElement;
    const { marginBottom } = getComputedStyle(tablist);
    page?.style.setProperty(
        '--detail-panel-min',
        `${Math.max(0, scroller.clientHeight - tablist.offsetHeight - (parseFloat(marginBottom) || 0))}px`,
    );
    const target = Math.max(
        0,
        tablist.getBoundingClientRect().top -
            scroller.getBoundingClientRect().top +
            scroller.scrollTop,
    );
    const from = scroller.scrollTop;
    if (Math.abs(from - target) <= 1) return;
    const reducedMotion =
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ??
        false;
    // iOS Safari ignores a scroll set while the page still glides from a
    // flick; pausing scrolling for a frame stops the glide first.
    scroller.style.overflowY = 'hidden';
    // Moving to the tabs (up or down) is not someone reading back up: the
    // header stays out of the way of the tab bar it lands under.
    scroller.setAttribute('data-scripted-scroll', '');
    if (target > 0)
        scroller.parentElement?.setAttribute('data-header-hidden', '');
    const started = performance.now();
    let held = true;
    const release = () => {
        held = false;
    };
    scroller.addEventListener('touchstart', release, { passive: true });
    scroller.addEventListener('wheel', release, { passive: true });
    const step = () => {
        const elapsed = performance.now() - started;
        // Eases there, then holds it while a closing keyboard (the tap
        // ended an edit) settles, unless the person scrolls.
        if (held && elapsed < MOVE_MS + HOLD_MS) {
            const t = reducedMotion ? 1 : Math.min(1, elapsed / MOVE_MS);
            const top = Math.round(from + (target - from) * easeOut(t));
            if (Math.abs(scroller.scrollTop - top) > 1)
                scroller.scrollTop = top;
            if (elapsed > 0) scroller.style.overflowY = '';
            requestAnimationFrame(step);
            return;
        }
        scroller.style.overflowY = '';
        scroller.removeAttribute('data-scripted-scroll');
        scroller.removeEventListener('touchstart', release);
        scroller.removeEventListener('wheel', release);
    };
    step();
}
