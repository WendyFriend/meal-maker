export type Page = keyof typeof pageConfig;

export const mainPagePaths = {
    'meal-maker': '/',
    'my-journal': '/my-diary',
    'my-recipes': '/my-recipes',
    'my-ingredients': '/my-foods',
    profile: '/profile',
} as const;

export type MainPage = keyof typeof mainPagePaths;

// Old addresses that still open their page (My Plan became My Diary,
// My Ingredients became My Foods).
const legacyPaths: Record<string, MainPage> = {
    '/my-plan': 'my-journal',
    '/my-ingredients': 'my-ingredients',
    '/settings': 'profile',
};

/** Create Recipe's own address, as Shopify's /products/new. */
export const NEW_RECIPE_PATH = '/my-recipes/new';

/** Send Feedback's address, linked from the public Help & Support page. */
export const FEEDBACK_PATH = '/feedback';

/** Meal Maker Plus's address, linked from the public Pricing page. */
export const PLUS_PATH = '/plus';

/** Support Meal Maker's address (the tip jar, while on donations). */
export const SUPPORT_MEAL_MAKER_PATH = '/donate';

/** Profile › Daily targets' page on computers (phones show a sheet). */
export const DAILY_TARGETS_PATH = '/profile/daily-targets';

/** A saved recipe's own address (Recipe Detail). */
export function recipePath(id: string) {
    return `/my-recipes/${encodeURIComponent(id)}`;
}

/** A saved food's own address (its page in My Foods). */
export function foodPath(id: string) {
    return `/my-foods/${encodeURIComponent(id)}`;
}

/** The page an address opens, with the recipe or food it names, if any. */
export type Route = { page: Page; id?: string };

/** Sub-pages with one fixed address of their own. */
const subPagePaths: Partial<Record<Page, string>> = {
    'create-recipe': NEW_RECIPE_PATH,
    feedback: FEEDBACK_PATH,
    plus: PLUS_PATH,
    donate: SUPPORT_MEAL_MAKER_PATH,
    'daily-targets': DAILY_TARGETS_PATH,
};

/**
 * A sub-page's own address (Create Recipe, a recipe, a saved food, Send
 * Feedback, Plus); other sub-pages keep their tab's. `routeFromPath` reads it.
 */
export function subPagePath(page: Page, id?: string) {
    if (page === 'recipe-detail') return id ? recipePath(id) : undefined;
    if (page === 'ingredient-detail') return id ? foodPath(id) : undefined;
    return subPagePaths[page];
}

export function routeFromPath(pathname: string): Route | undefined {
    const path = pathname.replace(/\/+$/, '') || '/';
    const subPage = (Object.keys(subPagePaths) as Page[]).find(
        (page) => subPagePaths[page] === path,
    );
    if (subPage) return { page: subPage };
    const recipe = /^\/my-recipes\/([^/]+)$/.exec(path);
    if (recipe)
        return { page: 'recipe-detail', id: decodeURIComponent(recipe[1]) };
    const food = /^\/my-foods\/([^/]+)$/.exec(path);
    if (food)
        return { page: 'ingredient-detail', id: decodeURIComponent(food[1]) };
    if (legacyPaths[path]) return { page: legacyPaths[path] };
    const main = (Object.entries(mainPagePaths) as [MainPage, string][]).find(
        ([, route]) => route === path,
    )?.[0];
    return main && { page: main };
}

/** The main tab an address belongs to (a sub-page's parent). */
export function mainPageFromPath(pathname: string): MainPage | undefined {
    const route = routeFromPath(pathname);
    if (!route) return undefined;
    return pageConfig[route.page].type === 'main'
        ? (route.page as MainPage)
        : subPageParent[route.page];
}

export const pageConfig = {
    'meal-maker': {
        type: 'main',
        title: 'Meal Maker',
    },
    'my-ingredients': {
        type: 'main',
        title: 'My Foods',
    },
    'my-journal': { type: 'main', title: 'My Diary' },
    profile: { type: 'main', title: 'Profile' },
    'my-recipes': {
        type: 'main',
        title: 'My Meals',
    },
    'add-ingredient': {
        type: 'sub',
        title: 'Add Food',
    },
    'ingredient-detail': {
        type: 'sub',
        title: 'Food',
    },
    'recipe-detail': {
        type: 'sub',
        title: 'Recipe',
    },
    'create-recipe': {
        type: 'sub',
        title: 'Create Recipe',
    },
    // A Meal Maker photo with the foods found in it.
    'meal-photo': { type: 'sub', title: 'Photo' },
    'weekly-report': { type: 'sub', title: 'Weekly Report' },
    theme: { type: 'sub', title: 'Theme' },
    'daily-targets': { type: 'sub', title: 'Daily targets' },
    feedback: { type: 'sub', title: 'Send Feedback' },
    plus: { type: 'sub', title: 'Meal Maker Plus' },
    donate: { type: 'sub', title: 'Support Meal Maker' },
    // A My Diary meal shown as a recipe; it may not exist in My Recipes.
    'plan-meal-detail': {
        type: 'sub',
        title: 'Recipe',
    },
} as const;

/*
 * Sub-pages open on top of a parent page (see pageConfig). Entering a
 * sub-page pushes a browser history entry, so the mobile back gesture
 * (swipe from the left edge, Android back button) returns to the parent
 * page instead of leaving the app.
 */
/** The main tabs' short names (bottom tabs on phones, top tabs elsewhere; also a sub-page's back label on phones). */
export const tabLabels: Record<MainPage, string> = {
    'meal-maker': 'Create',
    'my-journal': 'Diary',
    'my-recipes': 'Recipes',
    'my-ingredients': 'Foods',
    profile: 'Profile',
};

export const subPageParent: Partial<Record<Page, MainPage>> = {
    'add-ingredient': 'my-ingredients',
    'ingredient-detail': 'my-ingredients',
    'recipe-detail': 'my-recipes',
    'create-recipe': 'my-recipes',
    'plan-meal-detail': 'my-journal',
    'meal-photo': 'meal-maker',
    'weekly-report': 'profile',
    theme: 'profile',
    'daily-targets': 'profile',
    feedback: 'profile',
    plus: 'profile',
    donate: 'profile',
};

/** The main tabs, in order, with their short names. */
export const mainTabs = (
    [
        'meal-maker',
        'my-journal',
        'my-recipes',
        'my-ingredients',
        'profile',
    ] as const
).map((page: MainPage) => ({ page, label: tabLabels[page] }));

/** Someone not signed in: Create, and Foods for the food database. */
export const guestTabs = mainTabs.filter(
    ({ page }) => page === 'meal-maker' || page === 'my-ingredients',
);
