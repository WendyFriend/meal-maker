/** A phone or tablet: fingers and, usually, an on-screen keyboard. */
export function isTouchScreen() {
    return window.matchMedia?.('(pointer: coarse)').matches ?? false;
}

/** Whether an on-screen keyboard is shrinking the view. */
export function isKeyboardOpen() {
    const viewport = window.visualViewport;
    return Boolean(viewport && viewport.height <= window.innerHeight - 100);
}
