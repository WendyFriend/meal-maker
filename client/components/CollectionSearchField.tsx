/** My Recipes' and My Foods' search pill (SavedCollection.css). */
export default function CollectionSearchField({
    value,
    onChange,
    placeholder,
    label,
}: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    label: string;
}) {
    return (
        <div className="saved-collection-search-field">
            <span className="saved-collection-search-icon" aria-hidden="true">
                <SearchIcon />
            </span>
            <input
                type="search"
                className="saved-collection-search-input"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                placeholder={placeholder}
                aria-label={label}
            />
        </div>
    );
}

export function SearchIcon() {
    return (
        <svg viewBox="0 0 24 24" fill="none">
            <circle cx="10.8" cy="10.8" r="6.8" />
            <path d="m16 16 4.2 4.2" />
        </svg>
    );
}
