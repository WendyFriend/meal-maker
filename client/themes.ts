/**
 * Colour themes (Profile › Theme, the `theme` page in ThemePage.tsx). Each sets `data-theme` on <html>, which
 * `themes.css` turns into its palette (Coral's is index.css's :root, the
 * base every theme overrides). Tomato is the default. The choice is saved with the account (`setAccountTheme` in
 * settings.ts) and kept on the device too, so the app opens in it at once,
 * signed out pages included.
 */
export const THEMES = [
    {
        id: 'tomato',
        group: 'light',
        name: 'Tomato',
        bg: '#fbf4ea',
        ink: '#2e4a2b',
        accent: '#e24a33',
    },
    {
        id: 'coral',
        group: 'light',
        name: 'Coral',
        bg: '#fcf1e6',
        ink: '#3d2a20',
        accent: '#f4796c',
    },
    {
        id: 'citrus',
        group: 'light',
        name: 'Citrus',
        bg: '#fdf5dc',
        ink: '#3b2a1a',
        accent: '#ee7d14',
    },
    {
        id: 'herb',
        group: 'light',
        name: 'Herb',
        bg: '#edf3e8',
        ink: '#1f3d2e',
        accent: '#3f9a55',
    },
    {
        id: 'berry',
        group: 'light',
        name: 'Berry',
        bg: '#fbf0f2',
        ink: '#43203a',
        accent: '#d9466f',
    },
    {
        id: 'classic',
        group: 'light',
        name: 'Classic',
        bg: '#fbf5ec',
        ink: '#244541',
        accent: '#f4796c',
    },
    {
        id: 'ember',
        group: 'bold',
        name: 'Ember',
        bg: '#f0eeea',
        ink: '#23201d',
        accent: '#e4572e',
    },
    {
        id: 'olive',
        group: 'bold',
        name: 'Olive',
        bg: '#eeeee3',
        ink: '#2b3320',
        accent: '#c4532c',
    },
    {
        id: 'graphite',
        group: 'bold',
        name: 'Graphite',
        bg: '#eeeeee',
        ink: '#22252a',
        accent: '#c8693a',
    },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

/** The Theme page's two lists. */
export const THEME_GROUPS = [
    { id: 'light', title: 'Warm & light' },
    { id: 'bold', title: 'Bold & earthy' },
] as const;
export const DEFAULT_THEME: ThemeId = 'tomato';

// v2: devices used to keep the old default, Coral, without anyone choosing
// it; a new key lets them start in Tomato (a chosen theme is on the account).
const STORAGE_KEY = 'meal-maker-theme-v2';

export function themeOf(id: unknown) {
    return THEMES.find((theme) => theme.id === id);
}

/** The theme kept on this device (the default without one). */
export function storedTheme(): ThemeId {
    try {
        return themeOf(localStorage.getItem(STORAGE_KEY))?.id ?? DEFAULT_THEME;
    } catch {
        return DEFAULT_THEME;
    }
}

/**
 * Shows a theme: its palette, and the browser's bars in its page colour.
 * Kept on the device so the next visit opens in it.
 */
export function applyTheme(id: unknown) {
    const theme = themeOf(id) ?? themeOf(DEFAULT_THEME)!;
    document.documentElement.dataset.theme = theme.id;
    document
        .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
        ?.setAttribute('content', theme.bg);
    try {
        localStorage.setItem(STORAGE_KEY, theme.id);
    } catch {
        // Storage unavailable: it still shows for this visit.
    }
}
