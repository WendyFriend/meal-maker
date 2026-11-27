/** A phone or tablet: fingers and, usually, an on-screen keyboard. */
export function isTouchScreen() {
    return window.matchMedia?.('(pointer: coarse)').matches ?? false;
}

/**
 * A phone: a touch screen at most 640px wide, where a field glides up under
 * the header so its suggestions get the room above the keyboard.
 */
export function isPhone() {
    return (
        window.matchMedia?.('(pointer: coarse) and (max-width: 640px)')
            .matches ?? false
    );
}

/** Whether an on-screen keyboard is shrinking the view. */
export function isKeyboardOpen() {
    const viewport = window.visualViewport;
    return Boolean(viewport && viewport.height <= window.innerHeight - 100);
}
