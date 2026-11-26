import { useLayoutEffect } from 'react';

/**
 * Tints the browser's own bars (`theme-color`) while `color` is given, then
 * puts the app's own colour back.
 */
export function useThemeColor(color: string | undefined) {
    useLayoutEffect(() => {
        const meta = document.querySelector<HTMLMetaElement>(
            'meta[name="theme-color"]',
        );
        if (!meta || !color) return;
        const before = meta.content;
        meta.content = color;
        return () => {
            meta.content = before;
        };
    }, [color]);
}
