/**
 * My Recipes' and My Foods' add action on larger screens: a labelled pill
 * at the end of the title row, as a website puts its main action, in place
 * of the phone's floating ＋ (hidden there; this hides on phones).
 */
export default function CollectionAddButton({
    label,
    onClick,
}: {
    label: string;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            className="collection-add-inline"
            onClick={onClick}
        >
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
            </svg>
            {label}
        </button>
    );
}
