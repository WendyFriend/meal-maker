import { useLayoutEffect, useRef, type RefObject } from 'react';
import { MOTION } from '../utils/motion';

const running = new WeakMap<Element, Animation>();

function reducedMotion() {
    return Boolean(
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    );
}

/**
 * Starts an element's glide, replacing one still running (it was measured
 * where it showed, so the new glide carries on from there).
 */
function glide(element: Element, keyframes: Keyframe[]) {
    if (!element.animate || reducedMotion()) return;
    const animation = element.animate(keyframes, {
        duration: MOTION.screen,
        easing: MOTION.ease,
    });
    running.set(element, animation);
    // While it glides, CSS can keep its content still (`[data-gliding]`),
    // e.g. no scrollbar flashing in a list that is only being revealed.
    element.setAttribute('data-gliding', '');
    const end = () => {
        if (running.get(element) !== animation) return;
        running.delete(element);
        element.removeAttribute('data-gliding');
    };
    // Through `finished`, so it settles before any `afterGlide` callback.
    animation.finished.then(end, end);
}

/** Runs `then` once the element's glide (if any) has ended. */
export function afterGlide(element: Element, then: () => void) {
    const animation = running.get(element);
    if (animation) animation.finished.then(then, () => {});
    else then();
}

/** Stops an element's glide, returning where it showed until now. */
function settle(element: Element) {
    const shown = element.getBoundingClientRect();
    running.get(element)?.cancel();
    running.delete(element);
    element.removeAttribute('data-gliding');
    return shown;
}

type Offset = { left: number; top: number };

/**
 * Glides the container's `[data-flip-id]` items from where they showed to
 * where they are after `change` (FLIP, transforms only), so items that
 * move because others came or went never jump, as Airbnb's lists don't.
 * New items are left to their own entrance.
 */
export function useFlipChildren(
    container: RefObject<HTMLElement | null>,
    change: unknown,
) {
    const previous = useRef<{
        root: HTMLElement | null;
        change: unknown;
        offsets: Map<string, Offset>;
    }>({ root: null, change: undefined, offsets: new Map() });

    // Every render keeps note of where items rest (things around them may
    // have moved them since), and a `change` glides the ones that moved.
    useLayoutEffect(() => {
        const root = container.current;
        if (!root) return;
        const same = previous.current.root === root;
        const before = same
            ? previous.current.offsets
            : new Map<string, Offset>();
        const box = root.getBoundingClientRect();
        const offsetOf = (rect: DOMRect) => ({
            left: rect.left - box.left + root.scrollLeft,
            top: rect.top - box.top + root.scrollTop,
        });
        const items = root.querySelectorAll<HTMLElement>('[data-flip-id]');
        if (same && Object.is(previous.current.change, change)) {
            for (const item of items)
                if (!running.has(item))
                    before.set(
                        item.getAttribute('data-flip-id')!,
                        offsetOf(item.getBoundingClientRect()),
                    );
            return;
        }
        const offsets = new Map<string, Offset>();
        for (const item of items) {
            const id = item.getAttribute('data-flip-id')!;
            // Where it showed (mid-glide, perhaps), then where it belongs.
            const wasRunning = running.has(item);
            const shown = offsetOf(settle(item));
            const now = offsetOf(item.getBoundingClientRect());
            offsets.set(id, now);
            const from = wasRunning ? shown : before.get(id);
            if (!from) continue;
            const dx = from.left - now.left;
            const dy = from.top - now.top;
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
            glide(item, [
                { transform: `translate(${dx}px, ${dy}px)` },
                { transform: 'none' },
            ]);
        }
        previous.current = { root, change, offsets };
    });
}

/**
 * Eases a container to its new height after `change` (a row of chips
 * coming or going) instead of letting it, and everything after it, jump.
 * This one height animation is the exception to transform-only motion:
 * the content below has to follow it in the flow.
 */
export function useSmoothHeight(
    container: RefObject<HTMLElement | null>,
    change: unknown,
) {
    const previous = useRef<{ root: HTMLElement | null; height: number }>({
        root: null,
        height: 0,
    });

    useLayoutEffect(() => {
        const root = container.current;
        if (!root) return;
        const wasRunning = running.has(root);
        const shown = settle(root).height;
        const height = root.getBoundingClientRect().height;
        const was = previous.current;
        previous.current = { root, height };
        if (was.root !== root) return;
        const from = wasRunning ? shown : was.height;
        if (Math.abs(from - height) < 1) return;
        const frame = frameOf(root);
        glide(root, [
            { height: `${from - frame}px`, overflow: 'hidden' },
            { height: `${height - frame}px`, overflow: 'hidden' },
        ]);
    }, [container, change]);
}

/** Padding and border, which keyframe heights leave out in content-box. */
function frameOf(root: HTMLElement) {
    const style = getComputedStyle(root);
    return style.boxSizing === 'border-box'
        ? 0
        : parseFloat(style.paddingTop) +
              parseFloat(style.paddingBottom) +
              parseFloat(style.borderTopWidth) +
              parseFloat(style.borderBottomWidth);
}
