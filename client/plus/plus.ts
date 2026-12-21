import { useSyncExternalStore } from 'react';
import { getRecentUses, type Membership } from '../services/membershipService';
import { getPaymentModel, isAppAdmin } from '../services/appSettingsService';
import {
    DEFAULT_PAYMENT_MODEL,
    FREE_PER_WEEK,
    isPaymentModel,
    PLUS_STATUSES,
    PLUS_TRIAL_DAYS,
    WEEK_MS,
    type Allowance,
    type PaymentModel,
    type Plan,
} from '../../shared/plus';
import { plusPreview } from './plusPreview';

export {
    FREE_PER_WEEK,
    PLUS_TRIAL_DAYS,
    type Allowance,
    type PaymentModel,
    type Plan,
};

/**
 * Meal Maker Plus in the app: whether the signed-in person is a member, the
 * free weekly allowances everyone else gets, and the gentle prompt shown
 * when one runs out (PlusPrompt, hosted by App). Allowances count the last
 * 7 days: on the account (`plus_usage`, so they follow the person to every
 * device), or on this device for a guest.
 */

/** Plus is charged in US dollars, so prices say so ("US$2.99"). */
export const PLUS_PRICES = { monthly: 2.99, yearly: 24.99 } as const;
export const plusPrice = (amount: number) => `US$${amount.toFixed(2)}`;
/** What yearly saves over twelve months, in whole percent. */
export const plusYearlySaving = Math.round(
    (1 - PLUS_PRICES.yearly / (PLUS_PRICES.monthly * 12)) * 100,
);

/** What a prompt is about: an allowance that ran out, or a Plus feature. */
export type PlusFeature = Allowance | 'photos';

const DAY_MS = 24 * 60 * 60 * 1000;

export function isPlusMembership(membership: Membership | null | undefined) {
    return Boolean(membership && PLUS_STATUSES.has(membership.status));
}

/**
 * Where a membership stands, as Spotify's account page tells it: never had
 * one, in the free week (or cancelled during it), paid (or cancelled, ending
 * on its date), a payment being retried, or ended.
 */
export type MembershipState =
    | 'none'
    | 'trial'
    | 'trial-cancelled'
    | 'active'
    | 'cancelled'
    | 'past-due'
    | 'ended';

export function membershipState(
    membership: Membership | null | undefined,
): MembershipState {
    if (!membership) return 'none';
    if (!isPlusMembership(membership)) return 'ended';
    if (membership.status === 'past_due') return 'past-due';
    if (membership.status === 'trialing')
        return membership.cancelAtPeriodEnd ? 'trial-cancelled' : 'trial';
    return membership.cancelAtPeriodEnd ? 'cancelled' : 'active';
}

/** A plan's price in words, as "US$24.99 a year". */
export function planPrice(plan: Plan | null) {
    return plan === 'monthly'
        ? `${plusPrice(PLUS_PRICES.monthly)} a month`
        : `${plusPrice(PLUS_PRICES.yearly)} a year`;
}

/** A membership date in words: "14 December 2026", or "14 Dec" short. */
export function plusDate(
    value: string | number | Date | undefined,
    short = false,
) {
    if (value == null) return '';
    return new Date(value).toLocaleDateString(
        'en-AU',
        short
            ? { day: 'numeric', month: 'short' }
            : { day: 'numeric', month: 'long', year: 'numeric' },
    );
}

/** The free week's end if a trial started now. */
export function trialEndFrom(now = Date.now()) {
    return now + PLUS_TRIAL_DAYS * DAY_MS;
}

/** The note beside Profile's Membership row. */
export function membershipLabel(membership: Membership | null | undefined) {
    const ends = plusDate(membership?.currentPeriodEnd, true);
    switch (membershipState(membership)) {
        case 'none':
            return 'Try free';
        case 'trial':
            return ends ? `Free until ${ends}` : 'Free week';
        case 'trial-cancelled':
        case 'cancelled':
            return ends ? `Ends ${ends}` : 'Ending';
        case 'past-due':
            return 'Payment failed';
        case 'ended':
            return 'Rejoin';
        default:
            return 'Member';
    }
}

/** How long before the free week ends the app reminds them. */
const TRIAL_REMINDER_MS = 2 * DAY_MS;

const remindedKey = (userId: string) => `meal-maker-plus-reminded:${userId}`;

/**
 * What the app should tell a member as it opens, as Spotify reminds before
 * a free trial ends and warns when a payment fails: the free week ending
 * within two days (once per free week), or a payment being retried.
 */
export function plusNotice(
    userId: string | null,
    membership: Membership | null | undefined,
    now: number,
): { kind: 'trial-ending' | 'past-due'; ends: string } | undefined {
    if (!userId || !membership) return undefined;
    const state = membershipState(membership);
    const ends = membership.currentPeriodEnd ?? '';
    if (state === 'past-due') return { kind: 'past-due', ends };
    if (state !== 'trial' || !ends) return undefined;
    const left = new Date(ends).getTime() - now;
    if (left <= 0 || left > TRIAL_REMINDER_MS) return undefined;
    if (localStorage.getItem(remindedKey(userId)) === ends) return undefined;
    return { kind: 'trial-ending', ends };
}

/** Remembers the free-week reminder was shown, so it shows once. */
export function markTrialReminded(userId: string, ends: string) {
    if (plusPreview) return;
    localStorage.setItem(remindedKey(userId), ends);
}

type Uses = Partial<Record<Allowance, number[]>>;
type State = {
    userId: string | null;
    membership: Membership | null;
    /** Whether the membership is known yet (loaded, or remembered here). */
    known: boolean;
    /** The account's uses this week, as last loaded and since recorded. */
    uses: Uses;
    prompt: PlusFeature | null;
    /** How Meal Maker is paid for: on donations nothing is limited. */
    model: PaymentModel;
    /** Whether this account may switch the payment model (Profile). */
    appAdmin: boolean;
};
const modelKey = 'meal-maker-payment-model';

/** The payment model last loaded on this device, so nothing flashes. */
function rememberedModel(): PaymentModel {
    try {
        const saved = localStorage.getItem(modelKey);
        return isPaymentModel(saved) ? saved : DEFAULT_PAYMENT_MODEL;
    } catch {
        return DEFAULT_PAYMENT_MODEL;
    }
}

let state: State = {
    userId: null,
    membership: null,
    known: true,
    uses: {},
    prompt: null,
    model: rememberedModel(),
    appAdmin: false,
};
const listeners = new Set<() => void>();

function update(change: Partial<State>) {
    state = { ...state, ...change };
    for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

const membershipKey = (userId: string) =>
    `meal-maker-plus-membership:${userId}`;

/** The membership last loaded for this account on this device, if any. */
function rememberedMembership(userId: string): Membership | null | undefined {
    try {
        const saved = localStorage.getItem(membershipKey(userId));
        return saved == null ? undefined : (JSON.parse(saved) as Membership);
    } catch {
        return undefined;
    }
}

/**
 * Set by PlusHost as the person signs in and their membership loads.
 * Without a membership (signing in, before it loads) the one last loaded
 * on this device is shown, so a member never flashes as free on opening
 * the app; with none (a new device), it is unknown until it loads, and
 * pages leave what depends on it blank (`usePlus` `known`). It only decides
 * what is shown, as the server enforces Plus.
 */
export function setPlusAccount(
    userId: string | null,
    membership?: Membership | null,
) {
    if (membership !== undefined && userId && !plusPreview)
        try {
            localStorage.setItem(
                membershipKey(userId),
                JSON.stringify(membership),
            );
        } catch {
            // Storage unavailable: the next opening waits for the load.
        }
    if (userId === state.userId) {
        if (membership !== undefined) update({ membership, known: true });
        return;
    }
    const shown =
        membership !== undefined
            ? membership
            : userId && !plusPreview
              ? rememberedMembership(userId)
              : null;
    update({
        userId,
        membership: shown ?? null,
        known: !userId || shown !== undefined,
        uses: {},
        appAdmin: false,
    });
}

/** The membership could not load (offline, say): what is shown stays. */
export function plusLoadFailed() {
    if (!state.known) update({ known: true });
}

/** Shows a payment model, remembered on this device for the next opening. */
export function setPaymentModel(model: PaymentModel) {
    try {
        localStorage.setItem(modelKey, model);
    } catch {
        // Storage unavailable: the next opening waits for the load.
    }
    if (model !== state.model) update({ model });
}

/**
 * Loads the payment model (on opening and whenever the app is shown again,
 * signed in or not); what is shown stays if it can't be read.
 */
export async function loadPaymentModel() {
    const model = await getPaymentModel().catch(() => undefined);
    if (model) setPaymentModel(model);
}

/** Loads whether the signed-in account may switch the payment model. */
export async function loadAppAdmin(userId: string | null) {
    const appAdmin = userId
        ? await isAppAdmin(userId).catch(() => false)
        : false;
    if (state.userId === userId && appAdmin !== state.appAdmin)
        update({ appAdmin });
}

/** How Meal Maker is paid for right now, kept current on every page. */
export function usePaymentModel() {
    return useSyncExternalStore(subscribe, () => state.model);
}

export function useAppAdmin() {
    return useSyncExternalStore(subscribe, () => state.appAdmin);
}

/** Whether Meal Maker Plus (and the free limits) are on. */
export const plusOffered = () => state.model === 'plus';

/** Loads the account's uses this week (on sign-in and when shown again). */
export async function loadPlusUses(now = Date.now()) {
    const userId = state.userId;
    if (!userId) return;
    const uses = await getRecentUses(new Date(now - WEEK_MS));
    if (state.userId === userId) update({ uses });
}

/**
 * The membership, whether it is Plus, and whether that is known yet (pages
 * leave what depends on it blank until it is), kept current on every page.
 */
export function usePlus() {
    const membership = useSyncExternalStore(subscribe, () => state.membership);
    const known = useSyncExternalStore(subscribe, () => state.known);
    const model = usePaymentModel();
    const isPlus = isPlusMembership(membership);
    // Everything Plus unlocks: for members, and for everyone on donations.
    return { membership, isPlus, known, unlimited: isPlus || model !== 'plus' };
}

export function usePlusPrompt() {
    return useSyncExternalStore(subscribe, () => state.prompt);
}

export function openPlusPrompt(feature: PlusFeature) {
    update({ prompt: feature });
}

export function closePlusPrompt() {
    update({ prompt: null });
}

export function isPlus() {
    return isPlusMembership(state.membership);
}

/** Nothing is limited: a member, or anyone while on donations. */
const unlimited = () => !plusOffered() || isPlus();

const guestKey = 'meal-maker-usage:guest';

function guestUses(): Uses {
    try {
        return JSON.parse(localStorage.getItem(guestKey) ?? '{}') as Uses;
    } catch {
        return {};
    }
}

/** This week's uses of each allowance, oldest first. */
function usesOf(kind: Allowance, now = Date.now()): number[] {
    const uses = state.userId ? state.uses : guestUses();
    return (uses[kind] ?? []).filter((time) => now - time < WEEK_MS);
}

/** Free uses left this week (Infinity for members). */
export function allowanceLeft(kind: Allowance, now = Date.now()) {
    if (unlimited()) return Infinity;
    return Math.max(0, FREE_PER_WEEK[kind] - usesOf(kind, now).length);
}

/** When the next free use comes back, once the week's are used up. */
export function allowanceReturns(kind: Allowance, now = Date.now()) {
    const [oldest] = usesOf(kind, now);
    return oldest === undefined ? undefined : new Date(oldest + WEEK_MS);
}

/**
 * Whether a use may go ahead: always for members; otherwise while free
 * uses are left, else the Plus prompt opens and it may not.
 */
export function canUse(kind: Allowance) {
    if (allowanceLeft(kind) > 0) return true;
    openPlusPrompt(kind);
    return false;
}

/**
 * Counts a free use once it has worked (members' uses aren't counted): on
 * the device for a guest; for an account the server already has (see
 * `server/billing/allowance.ts`), so this only updates what the app shows.
 */
export function recordUse(kind: Allowance, now = Date.now()) {
    if (unlimited()) return;
    const uses = { ...(state.userId ? state.uses : guestUses()) };
    uses[kind] = [...usesOf(kind, now), now];
    if (state.userId) {
        // The server counted it on the account; this keeps the app in step.
        update({ uses });
        return;
    }
    try {
        localStorage.setItem(guestKey, JSON.stringify(uses));
    } catch {
        // Storage unavailable: the use simply isn't counted.
    }
}

/** Free accounts keep one photo per recipe or food; Plus adds more. */
export function canAddPhoto(photoCount: number) {
    if (unlimited() || photoCount < 1) return true;
    openPlusPrompt('photos');
    return false;
}

/**
 * A request the server refused because this week's free uses are gone
 * (another device used them, say): opens the Plus prompt and reloads the
 * count. True when that was the answer.
 */
export function plusLimitReached(status: number, body: unknown) {
    const kind = (body as { plusLimit?: unknown } | null)?.plusLimit;
    if (status !== 402 || (kind !== 'meal' && kind !== 'scan')) return false;
    openPlusPrompt(kind);
    void loadPlusUses().catch(() => undefined);
    return true;
}
