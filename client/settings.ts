import { useContext, useSyncExternalStore } from 'react';
import { AuthContext } from './auth/context';
import { supabase } from './lib/supabase';
import { storedTheme, themeOf } from './themes';
import {
    parseTargetOverrides,
    parseTargetProfile,
    TARGET_NUTRIENTS,
    targetProfileValue,
    type TargetOverrides,
    type TargetProfile,
} from './utils/dailyTargets';
import {
    parseHiddenNutrients,
    type ChoosableNutrient,
} from './utils/shownNutrients';

/**
 * Display preferences saved with the account (Supabase user metadata), so
 * they follow the person to every device. A change shows at once on every
 * mounted page while it saves; a failure puts the old value back.
 */
const CALORIE_BARS = 'recipe_calorie_bars';
const THEME = 'theme';
const NUTRIENT_TARGETS = 'nutrient_targets';
const TARGET_OVERRIDES = 'nutrient_target_overrides';
const HIDDEN_NUTRIENTS = 'hidden_nutrients';
type Key =
    | typeof HIDDEN_NUTRIENTS
    | typeof CALORIE_BARS
    | typeof THEME
    | typeof NUTRIENT_TARGETS
    | typeof TARGET_OVERRIDES;

const listeners = new Set<() => void>();
/** Changes not yet in the session's user, for whom they were made. */
let pending: { userId: string; values: Partial<Record<Key, unknown>> } = {
    userId: '',
    values: {},
};

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

function notify() {
    for (const listener of listeners) listener();
}

/** A setting as the signed-in person last chose it (undefined if never). */
function useAccountSetting(key: Key): unknown {
    const user = useContext(AuthContext)?.user;
    const changes = useSyncExternalStore(subscribe, () => pending);
    if (!user) return undefined;
    if (changes.userId === user.id && key in changes.values)
        return changes.values[key];
    return user.user_metadata?.[key] as unknown;
}

async function setAccountSetting(userId: string, key: Key, value: unknown) {
    const before = pending;
    pending = {
        userId,
        values: {
            ...(pending.userId === userId ? pending.values : {}),
            [key]: value,
        },
    };
    notify();
    try {
        const { error } = await supabase.auth.updateUser({
            data: { [key]: value },
        });
        if (error) throw error;
    } catch (error) {
        if (pending.userId === userId && pending.values[key] === value) {
            pending = before;
            notify();
        }
        throw error;
    }
}

/** Whether Recipe Detail and My Diary show each ingredient's calorie bar (on by default). */
export function useCalorieBars() {
    return useAccountSetting(CALORIE_BARS) !== false;
}

export function setCalorieBars(userId: string, show: boolean) {
    return setAccountSetting(userId, CALORIE_BARS, show);
}

/** The theme the signed-in person chose (see themes.ts), if any. */
export function useAccountTheme() {
    const theme = useAccountSetting(THEME);
    return typeof theme === 'string' ? theme : undefined;
}

export function setAccountTheme(userId: string, theme: string) {
    return setAccountSetting(userId, THEME, theme);
}

/** The theme in use: the account's choice, else this device's. */
export function useChosenTheme() {
    return themeOf(useAccountTheme())?.id ?? storedTheme();
}

/** Whose daily targets Key nutrients use (utils/dailyTargets.ts): the
 *  food label's (null, by default) or one adult's. */
export function useTargetProfile(): TargetProfile {
    return parseTargetProfile(useAccountSetting(NUTRIENT_TARGETS));
}

export function setTargetProfile(userId: string, profile: TargetProfile) {
    return setAccountSetting(
        userId,
        NUTRIENT_TARGETS,
        targetProfileValue(profile),
    );
}

/** The person's own numbers for some nutrients, over either basis. */
export function useTargetOverrides(): TargetOverrides {
    return parseTargetOverrides(useAccountSetting(TARGET_OVERRIDES));
}

export function setTargetOverrides(userId: string, overrides: TargetOverrides) {
    return setAccountSetting(userId, TARGET_OVERRIDES, overrides);
}

/** The nutrients the person chose not to see (utils/shownNutrients.ts). */
export function useHiddenNutrients(): ChoosableNutrient[] {
    return parseHiddenNutrients(useAccountSetting(HIDDEN_NUTRIENTS));
}

/** Whether a nutrient shows (all do until hidden, and for guests). */
export function useShowsNutrient() {
    const hidden = useHiddenNutrients();
    return (id: ChoosableNutrient) => !hidden.includes(id);
}

export function setHiddenNutrients(
    userId: string,
    hidden: readonly ChoosableNutrient[],
) {
    return setAccountSetting(userId, HIDDEN_NUTRIENTS, hidden);
}

/** Whether any of Key nutrients' rows show (else the section goes). */
export function useShowsKeyNutrients() {
    return TARGET_NUTRIENTS.some(useShowsNutrient());
}
