import { useLayoutEffect } from 'react';

/**
 * Keeps `--content-left` on `app` at the left edge of the page's content
 * column (the first child of `.page-content` that takes up room), so the
 * header's ‹ can sit just beside the content on wide screens instead of
 * in the window's corner. Columns differ by page (640, 720, 760px…), so
 * it is measured, on page changes, resizes and as the column appears or
 * changes width.
 */
export function useContentEdge(app: HTMLElement | null, page: string) {
    useLayoutEffect(() => {
        const content = app?.querySelector<HTMLElement>('.page-content');
        if (!app || !content || typeof ResizeObserver === 'undefined') return;
        let frame = 0;
        const measure = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const column = [...content.children].find(
                    (child) => child.getBoundingClientRect().width > 0,
                );
                const left = column
                    ? column.getBoundingClientRect().left -
                      app.getBoundingClientRect().left
                    : 0;
                app.style.setProperty(
                    '--content-left',
                    `${Math.round(left)}px`,
                );
            });
        };
        // The column can change width as it renders (Recipe Detail narrows
        // once its recipe shows), so each child is watched as well.
        const resize = new ResizeObserver(measure);
        const watch = () => {
            resize.disconnect();
            resize.observe(content);
            for (const child of content.children) resize.observe(child);
            measure();
        };
        watch();
        const children = new MutationObserver(watch);
        children.observe(content, { childList: true });
        // A sub-page slides in: measure again where it comes to rest.
        app.addEventListener('animationend', measure);
        return () => {
            cancelAnimationFrame(frame);
            resize.disconnect();
            children.disconnect();
            app.removeEventListener('animationend', measure);
        };
    }, [app, page]);
}
