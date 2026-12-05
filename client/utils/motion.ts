/**
 * Shared motion, so every screen change feels the same (the CSS twins are
 * --motion-fade, --motion-screen and --motion-ease in index.css).
 */
export const MOTION = {
    /** A cross-fade, or anything leaving. */
    fade: 200,
    /** A screen sliding, or a picture moving between screens. */
    screen: 300,
    ease: 'cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

/** Whether the person asked for less motion. */
export function reducedMotion() {
    return (
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    );
}

/**
 * Animates an element, then calls `done` once. With reduced motion (or no
 * support, as in tests) nothing moves and `done` is called at once.
 */
export function animate(
    element: Element | null | undefined,
    keyframes: Keyframe[],
    options: KeyframeAnimationOptions,
    done?: () => void,
) {
    if (!element?.animate || reducedMotion()) {
        done?.();
        return;
    }
    const animation = element.animate(keyframes, {
        easing: MOTION.ease,
        ...options,
    });
    if (!done) return;
    let finished = false;
    const finish = () => {
        if (finished) return;
        finished = true;
        done();
    };
    animation.onfinish = finish;
    // Should the browser pause or drop the animation, still finish.
    window.setTimeout(finish, Number(options.duration ?? 0) + 100);
}
