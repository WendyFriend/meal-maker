import { flushSync } from 'react-dom';
import { animate, MOTION, reducedMotion } from './motion';

/**
 * Rows coming and going, the same everywhere (My Diary's foods and meals,
 * ingredient editors, My Recipes and My Foods): a row that arrives opens
 * up in place, pushing what follows down rather than jumping it, and one
 * that leaves collapses and fades. Reduced motion skips both.
 */

/** Removed and added rows glide this long, matching `useRowExit`. */
export const ROW_ENTER_MS = MOTION.screen;

/**
 * Opens `row` up from nothing to its height, then (with `highlight`) gives
 * it the soft accent wash new rows get (`saved-collection-row-new`).
 */
export function rowEnter(
    row: HTMLElement | null | undefined,
    { highlight = false }: { highlight?: boolean } = {},
) {
    if (!row) return;
    const wash = () => {
        if (!highlight) return;
        row.classList.add('saved-collection-row-new');
        row.addEventListener(
            'animationend',
            () => row.classList.remove('saved-collection-row-new'),
            { once: true },
        );
    };
    if (reducedMotion()) {
        wash();
        return;
    }
    // A card in a grid (My Recipes' wide cards) grows in instead.
    const parent = row.parentElement;
    if (parent && getComputedStyle(parent).display === 'grid') {
        cardEnter(row);
        wash();
        return;
    }
    const height = row.getBoundingClientRect().height;
    const overflow = row.style.overflow;
    row.style.overflow = 'hidden';
    animate(
        row,
        [
            { height: '0px', opacity: 0 },
            { height: `${height}px`, opacity: 1 },
        ],
        { duration: ROW_ENTER_MS },
        () => {
            row.style.overflow = overflow;
            wash();
        },
    );
}

/**
 * Fades a row in without changing its size: for rows holding a field that
 * takes focus as they arrive (a field must never move under the keyboard).
 */
export function rowFadeIn(row: HTMLElement | null | undefined) {
    animate(row, [{ opacity: 0 }, { opacity: 1 }], {
        duration: MOTION.fade,
        easing: 'ease-out',
    });
}

/** A card in a grid grows in from a little smaller. */
export function cardEnter(card: HTMLElement | null | undefined) {
    animate(
        card,
        [
            { opacity: 0, transform: 'scale(0.94)' },
            { opacity: 1, transform: 'none' },
        ],
        { duration: ROW_ENTER_MS },
    );
}

/**
 * Collapses `row` and fades it, then runs `remove` (flushed at once, so a
 * row React reuses for the next item never shows at full height first).
 * Without the row, or with reduced motion, `remove` runs straight away.
 */
export function rowExit(
    row: HTMLElement | null | undefined,
    remove: () => void,
) {
    if (!row?.animate || reducedMotion()) {
        remove();
        return;
    }
    const height = row.getBoundingClientRect().height;
    const overflow = row.style.overflow;
    row.style.overflow = 'hidden';
    row.style.pointerEvents = 'none';
    const animation = row.animate(
        [
            { height: `${height}px`, opacity: 1 },
            {
                height: '0px',
                opacity: 0,
                marginTop: '0px',
                marginBottom: '0px',
                paddingTop: '0px',
                paddingBottom: '0px',
            },
        ],
        { duration: 180, easing: 'ease-in', fill: 'forwards' },
    );
    let finished = false;
    const finish = () => {
        if (finished) return;
        finished = true;
        flushSync(remove);
        animation.cancel();
        row.style.overflow = overflow;
        row.style.pointerEvents = '';
    };
    animation.onfinish = finish;
    window.setTimeout(finish, 280);
}

/** Runs `then` after the next render has reached the page. */
export function afterRender(then: () => void) {
    requestAnimationFrame(() => then());
}
