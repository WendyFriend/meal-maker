/**
 * Matches an ingredient's shown amount, e.g. "100 g": its unit is a span of
 * its own, so plain text matching would see "100" and " g" apart.
 */
export function amountText(text: string) {
    return (_content: string, element: Element | null) =>
        Boolean(
            element?.classList.contains('ingredient-weight-readonly') &&
            element.textContent === text,
        );
}
