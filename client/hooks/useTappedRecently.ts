import { useEffect, useRef } from 'react';

/**
 * Whether the page was touched or clicked within `ms`, and not typed in
 * since: tells a tap on a field apart from focus moved by the keyboard (a
 * phone number pad's "next" key, which has no Enter).
 */
export function useTappedRecently(ms = 800) {
    const lastTap = useRef(-Infinity);
    useEffect(() => {
        const tapped = () => {
            lastTap.current = performance.now();
        };
        const typed = () => {
            lastTap.current = -Infinity;
        };
        document.addEventListener('pointerdown', tapped, true);
        document.addEventListener('keydown', typed, true);
        document.addEventListener('input', typed, true);
        return () => {
            document.removeEventListener('pointerdown', tapped, true);
            document.removeEventListener('keydown', typed, true);
            document.removeEventListener('input', typed, true);
        };
    }, []);
    return () => performance.now() - lastTap.current <= ms;
}
