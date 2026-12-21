import { lazy, Suspense, useEffect, useLayoutEffect, useState } from 'react';
import ActionToast from '../components/ActionToast';
import { addDays, localDateValue } from '../journal/nutrition';
import { getMembership } from '../services/membershipService';
import {
    closePlusPrompt,
    isPlusMembership,
    loadAppAdmin,
    loadPaymentModel,
    loadPlusUses,
    markTrialReminded,
    plusLoadFailed,
    planPrice,
    plusNotice,
    setPlusAccount,
    usePaymentModel,
    usePlus,
    usePlusPrompt,
} from './plus';
import { PlusIcon } from './PlusFeatures';
import PlusPrompt from './PlusPrompt';

// Shown once, back from Checkout: loaded only then.
const PlusWelcome = lazy(() => import('./PlusWelcome'));

const WELCOME_PARAM = 'plus';
const POLL_MS = 2000;
const POLL_TRIES = 15;

/**
 * Whether this load came back from a completed Checkout, read as the app
 * starts: App tidies the address (dropping the query) before the signed-in
 * shell, and so this host, mounts. Consumed by the first welcome.
 */
let backFromCheckout =
    typeof window !== 'undefined' &&
    new URL(window.location.href).searchParams.get(WELCOME_PARAM) === 'welcome';

/**
 * Keeps Plus current for the signed-in person (the membership and this
 * week's free uses, loaded on sign-in and whenever the app is shown again,
 * e.g. back from Stripe or from another device), welcomes a new
 * member back from Checkout with `PlusWelcome` (Stripe's webhook can land
 * a moment later, so it checks again for a little while), and shows the Plus prompt.
 */
export default function PlusHost({
    userId,
    onOpenPlus,
    onStart = () => undefined,
}: {
    /** None for a guest, whose prompt leads to a free account. */
    userId: string | null;
    onOpenPlus: () => void;
    /** The welcome's Start cooking: into the app. */
    onStart?: () => void;
}) {
    const plusOn = usePaymentModel() === 'plus';
    const prompt = usePlusPrompt();
    const { membership } = usePlus();
    const [openedAt] = useState(() => Date.now());
    const [noticeClosed, setNoticeClosed] = useState(false);
    const notice =
        noticeClosed || !plusOn
            ? undefined
            : plusNotice(userId, membership, openedAt);
    // Checkout only returns with the param once it worked: welcome them at once.
    const [welcome, setWelcome] = useState(
        () => userId != null && backFromCheckout,
    );

    // Before the first paint, so the remembered membership shows at once.
    useLayoutEffect(() => setPlusAccount(userId), [userId]);

    // How Meal Maker is paid for, for everyone (guests too), on opening and
    // whenever the app is shown again; and whether this account may switch it.
    useEffect(() => {
        void loadPaymentModel();
        void loadAppAdmin(userId);
        const onShow = () => {
            if (document.visibilityState === 'visible') void loadPaymentModel();
        };
        document.addEventListener('visibilitychange', onShow);
        return () => document.removeEventListener('visibilitychange', onShow);
    }, [userId]);

    useEffect(() => {
        if (!userId) return;
        let active = true;
        let timer = 0;
        const load = async () => {
            try {
                const membership = await getMembership();
                if (active) setPlusAccount(userId, membership);
                return membership;
            } catch {
                // No membership table yet, or offline: what is shown stays.
                if (active) plusLoadFailed();
                return null;
            }
        };
        if (backFromCheckout) {
            backFromCheckout = false;
            const url = new URL(window.location.href);
            url.searchParams.delete(WELCOME_PARAM);
            window.history.replaceState(window.history.state, '', url);
            let tries = 0;
            const poll = async () => {
                const membership = await load();
                if (!active || isPlusMembership(membership)) return;
                if (++tries < POLL_TRIES)
                    timer = window.setTimeout(() => void poll(), POLL_MS);
            };
            void poll();
        } else void load();
        // No usage table yet, or offline: what is known stays.
        const loadUses = () => void loadPlusUses().catch(() => undefined);
        loadUses();
        const onShow = () => {
            if (document.visibilityState !== 'visible') return;
            void load();
            loadUses();
        };
        document.addEventListener('visibilitychange', onShow);
        return () => {
            active = false;
            window.clearTimeout(timer);
            document.removeEventListener('visibilitychange', onShow);
        };
    }, [userId]);

    return (
        <>
            {prompt && plusOn && (
                <PlusPrompt
                    feature={prompt}
                    guest={!userId}
                    onOpenPlus={onOpenPlus}
                    onClose={closePlusPrompt}
                />
            )}
            {notice && !welcome && !prompt && (
                <ActionToast
                    placement="floating"
                    icon={notice.kind === 'past-due' ? '!' : <PlusIcon />}
                    message={
                        notice.kind === 'past-due'
                            ? 'We couldn’t take your Plus payment.'
                            : `Your free week ends ${weekday(notice.ends)}.`
                    }
                    detail={
                        notice.kind === 'past-due'
                            ? 'Update your card to keep Plus.'
                            : `Then ${planPrice(membership?.plan ?? null)}. Cancel anytime before.`
                    }
                    durationMs={10000}
                    action={{
                        label: notice.kind === 'past-due' ? 'Update' : 'Manage',
                        onClick: onOpenPlus,
                    }}
                    onClose={() => {
                        if (userId && notice.kind === 'trial-ending')
                            markTrialReminded(userId, notice.ends);
                        setNoticeClosed(true);
                    }}
                />
            )}
            {welcome && (
                <Suspense fallback={null}>
                    <PlusWelcome
                        onStart={() => {
                            setWelcome(false);
                            onStart();
                        }}
                        onClose={() => setWelcome(false)}
                    />
                </Suspense>
            )}
        </>
    );
}

/** "today", "tomorrow" or "on Friday", for the free week's end. */
function weekday(iso: string) {
    const day = localDateValue(new Date(iso));
    const today = localDateValue();
    if (day === today) return 'today';
    if (day === addDays(today, 1)) return 'tomorrow';
    return `on ${new Date(iso).toLocaleDateString('en-AU', { weekday: 'long' })}`;
}
