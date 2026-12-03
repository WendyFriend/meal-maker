import { useCallback, useSyncExternalStore } from 'react';

// One MediaQueryList per query, so a render reads `.matches` instead of
// parsing the query again (getSnapshot runs on every render). Kept per
// `matchMedia`, which tests replace.
let lists = new Map<string, MediaQueryList | undefined>();
let listsFrom: typeof window.matchMedia | undefined;

function listFor(query: string) {
    if (listsFrom !== window.matchMedia) {
        listsFrom = window.matchMedia;
        lists = new Map();
    }
    if (!lists.has(query)) lists.set(query, window.matchMedia?.(query));
    return lists.get(query);
}

/** Whether a media query matches, following it as the window changes. */
export function useMediaQuery(query: string) {
    const subscribe = useCallback(
        (onChange: () => void) => {
            const media = listFor(query);
            media?.addEventListener?.('change', onChange);
            return () => media?.removeEventListener?.('change', onChange);
        },
        [query],
    );
    return useSyncExternalStore(
        subscribe,
        () => listFor(query)?.matches ?? false,
        () => false,
    );
}
