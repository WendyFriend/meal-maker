import { LISTING_QUERY } from '../utils/breakpoints';

/**
 * Whether a card (a recipe, a saved food) opens its page in a new tab, as
 * Airbnb's listing cards do on computers: wide screens with a mouse, in a
 * browser (an installed app keeps one window).
 */
export function opensCardsInNewTab() {
    return (
        window.matchMedia(
            `${LISTING_QUERY} and (hover: hover) and (pointer: fine)`,
        ).matches && !window.matchMedia('(display-mode: standalone)').matches
    );
}
