import {
    useEffect,
    useRef,
    useState,
    type MouseEvent,
    type PointerEvent,
} from 'react';

export function useCollectionSelection<T>({
    items,
    visibleItems,
    getId,
    onOpen,
    onDelete,
    search,
    isActive,
    onSelectionStart,
}: {
    items: T[];
    visibleItems: T[];
    getId: (item: T) => string;
    /** `viaLink`: a link row's click, already opening its own new tab. */
    onOpen: (item: T, viaLink: boolean) => void;
    /** Removes the rows at once (with Undo); selection then ends. */
    onDelete: (ids: string[]) => void;
    search: string;
    isActive: boolean;
    onSelectionStart?: () => void;
}) {
    const [selection, setSelection] = useState<Set<string> | null>(null);
    const timer = useRef<number | null>(null);
    const pressStart = useRef<{ x: number; y: number } | null>(null);
    const suppressClick = useRef(false);
    const selecting = selection !== null;
    const selectedItems = items.filter((item) => selection?.has(getId(item)));
    const selectable = visibleItems.filter((item) => getId(item));
    const allVisibleSelected =
        selectable.length > 0 &&
        selectable.every((item) => selection?.has(getId(item)));
    const selectAllLabel = allVisibleSelected
        ? search.trim()
            ? 'Deselect results'
            : 'Deselect all'
        : search.trim()
          ? 'Select results'
          : 'Select all';

    function endPress() {
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = null;
        pressStart.current = null;
    }
    function startPress(event: PointerEvent<HTMLElement>, item: T) {
        if (
            event.button !== 0 ||
            event.isPrimary === false ||
            !isActive ||
            !getId(item)
        )
            return;
        endPress();
        suppressClick.current = false;
        if (selecting) return;
        pressStart.current = { x: event.clientX, y: event.clientY };
        timer.current = window.setTimeout(() => {
            suppressClick.current = true;
            selectFrom(item);
        }, 500);
    }
    function movePress(event: PointerEvent<HTMLElement>) {
        const start = pressStart.current;
        if (
            start &&
            Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10
        ) {
            suppressClick.current = true;
            endPress();
        }
    }
    /** A row's click; a link row's opens unless this prevents it. */
    function clickItem(item: T, event?: MouseEvent<HTMLElement>) {
        if (suppressClick.current) {
            suppressClick.current = false;
            event?.preventDefault();
            return;
        }
        if (!selecting) {
            onOpen(item, event?.currentTarget instanceof HTMLAnchorElement);
            return;
        }
        event?.preventDefault();
        const id = getId(item);
        if (!id) return;
        setSelection((current) => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }
    function cancelSelection() {
        endPress();
        setSelection(null);
    }
    function toggleSelection() {
        if (selecting) cancelSelection();
        else {
            onSelectionStart?.();
            setSelection(new Set());
        }
    }
    /** Starts selecting with `item` already chosen (a long press, or a
        card's hover check). */
    function selectFrom(item: T) {
        const id = getId(item);
        if (!id || selecting) return;
        endPress();
        onSelectionStart?.();
        setSelection(new Set([id]));
    }
    function toggleVisible() {
        setSelection((current) => {
            const next = new Set(current);
            for (const item of selectable) {
                const id = getId(item);
                if (allVisibleSelected) next.delete(id);
                else next.add(id);
            }
            return next;
        });
    }
    function deleteSelected() {
        if (!selectedItems.length) return;
        onDelete(selectedItems.map(getId));
        cancelSelection();
    }
    useEffect(
        () => () => {
            if (timer.current !== null) window.clearTimeout(timer.current);
            timer.current = null;
            pressStart.current = null;
        },
        [isActive],
    );

    return {
        selecting,
        selectedItems,
        allVisibleSelected,
        selectAllLabel,
        isSelected: (item: T) => selection?.has(getId(item)) ?? false,
        selectableCount: selectable.length,
        startPress,
        movePress,
        endPress,
        clickItem,
        cancelSelection,
        selectFrom,
        toggleSelection,
        toggleVisible,
        deleteSelected,
        resetClickSuppression: () => {
            suppressClick.current = false;
        },
    };
}
