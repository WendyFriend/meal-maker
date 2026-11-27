import { useRef } from 'react';

export type DiaryView = 'meals' | 'foods' | 'nutrients';

const VIEWS: { id: DiaryView; label: string }[] = [
    { id: 'meals', label: 'Meals' },
    { id: 'foods', label: 'Food List' },
    { id: 'nutrients', label: 'Key nutrients' },
];

/** Ids shared by a view's tab and its panel. */
function diaryViewIds(idPrefix: string, view: DiaryView) {
    return {
        tab: `${idPrefix}-${view}-tab`,
        panel: `${idPrefix}-${view}-panel`,
    };
}

/**
 * My Diary's Meals | Food List | Key nutrients tabs (also on a shared day),
 * with arrow, Home and End keys.
 */
export default function DiaryViewTabs({
    view,
    onChange,
    idPrefix,
}: {
    view: DiaryView;
    onChange: (view: DiaryView) => void;
    idPrefix: string;
}) {
    const tabs = useRef(new Map<DiaryView, HTMLButtonElement>());
    return (
        <div
            className="journal-view-tabs"
            role="tablist"
            aria-label="Diary views"
            onKeyDown={(event) => {
                const index = VIEWS.findIndex(({ id }) => id === view);
                const next =
                    event.key === 'ArrowRight'
                        ? VIEWS[(index + 1) % VIEWS.length]
                        : event.key === 'ArrowLeft'
                          ? VIEWS[(index + VIEWS.length - 1) % VIEWS.length]
                          : event.key === 'Home'
                            ? VIEWS[0]
                            : event.key === 'End'
                              ? VIEWS[VIEWS.length - 1]
                              : undefined;
                if (!next) return;
                event.preventDefault();
                onChange(next.id);
                tabs.current.get(next.id)?.focus();
            }}
        >
            {VIEWS.map(({ id, label }) => {
                const ids = diaryViewIds(idPrefix, id);
                return (
                    <button
                        key={id}
                        ref={(node) => {
                            if (node) tabs.current.set(id, node);
                            else tabs.current.delete(id);
                        }}
                        type="button"
                        role="tab"
                        id={ids.tab}
                        aria-controls={ids.panel}
                        aria-selected={view === id}
                        tabIndex={view === id ? 0 : -1}
                        onClick={() => onChange(id)}
                    >
                        {label}
                    </button>
                );
            })}
        </div>
    );
}
