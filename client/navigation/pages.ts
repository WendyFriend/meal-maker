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

export function routeFromPath(pathname: string): Route | undefined {
    const path = pathname.replace(/\/+$/, '') || '/';
    if (path === NEW_RECIPE_PATH) return { page: 'create-recipe' };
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
    feedback: { type: 'sub', title: 'Send Feedback' },
    support: { type: 'sub', title: 'Support Meal Maker' },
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
    feedback: 'profile',
    support: 'profile',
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
