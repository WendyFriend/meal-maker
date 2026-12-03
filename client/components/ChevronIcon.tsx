/** A ‹ or › for stepping back and forward (days, weeks); styled by its button. */
export default function ChevronIcon({
    direction,
}: {
    direction: 'previous' | 'next';
}) {
    return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
                d={direction === 'previous' ? 'm14 6-6 6 6 6' : 'm10 6 6 6-6 6'}
            />
        </svg>
    );
}
