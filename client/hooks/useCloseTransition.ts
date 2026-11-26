import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { animate, MOTION } from '../utils/motion';

const FADE: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }];

/** How a dialog leaves; a full-screen cover goes down, as iOS's camera. */
const WAYS_OUT = {
    fade: { keyframes: FADE, duration: MOTION.fade },
    slide: {
        keyframes: [{ transform: 'none' }, { transform: 'translateY(100%)' }],
        duration: MOTION.screen,
    },
} satisfies Record<string, { keyframes: Keyframe[]; duration: number }>;

/**
 * Lets a dialog leave smoothly: `close(after)` plays its way out with its
 * backdrop, then calls `after` (which unmounts it). Once closing, further
 * calls are ignored. `data-closing` marks it meanwhile.
 */
export function useCloseTransition(
    panelRef: RefObject<HTMLElement | null>,
    way: keyof typeof WAYS_OUT = 'fade',
) {
    const closing = useRef(false);
    const mounted = useRef(false);
    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);
    return useCallback(
        (after: () => void) => {
            const panel = panelRef.current;
            if (closing.current) return;
            closing.current = true;
            if (panel) panel.dataset.closing = '';
            const { keyframes, duration } = WAYS_OUT[way];
            const options = { duration, fill: 'forwards' as const };
            animate(panel, FADE, { ...options, pseudoElement: '::backdrop' });
            animate(panel, keyframes, options, () => {
                if (mounted.current) after();
            });
        },
        [panelRef, way],
    );
}
