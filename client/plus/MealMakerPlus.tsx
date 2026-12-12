import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import ActionToast from '../components/ActionToast';
import LoadingSpinner from '../components/LoadingSpinner';
import {
    openPlusPortal,
    startPlusCheckout,
    type Membership,
} from '../services/membershipService';
import { LEGAL_PATHS } from '../legal/legalPaths';
import PricingContent from '../legal/PricingContent';
import '../legal/LegalPage.css';
import { rowEnter, rowExit } from '../utils/rowMotion';
import {
    PLUS_PRICES,
    PLUS_TRIAL_DAYS,
    membershipState,
    type MembershipState,
    type Plan,
    planPrice,
    plusDate,
    plusPrice,
    plusYearlySaving,
    trialEndFrom,
    usePlus,
} from './plus';
import { PlusFeatureList, PlusIcon } from './PlusFeatures';
import { plusPreview } from './plusPreview';
import '../Profile.css';
import '../FeedbackSupport.css';
import './Plus.css';

/**
 * Meal Maker Plus (Profile › Meal Maker Plus): what it adds and the two
 * plans, as subscription pages in popular apps show them: the features,
 * the yearly plan chosen first with its saving, one coral button (a free
 * week the first time) and the terms in plain words. Checkout and changes
 * happen on Stripe's pages. Members see their plan and Manage Subscription.
 */
export default function MealMakerPlus() {
    const { membership, isPlus, known } = usePlus();
    const [plan, setPlan] = useState<Plan>('yearly');
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState<{ key: number; message: string }>();
    // The Pricing page's plans and table, opened in place under the link.
    const [comparing, setComparing] = useState(false);
    const pricingRef = useRef<HTMLDivElement>(null);

    function toggleCompare() {
        if (!comparing) {
            flushSync(() => setComparing(true));
            rowEnter(pricingRef.current);
        } else rowExit(pricingRef.current, () => setComparing(false));
    }
    const state = membershipState(membership);
    // A first subscription starts with the free week (the server decides).
    const trial = state === 'none';
    // Its end as Checkout will set it, shown before they start (as Spotify).
    const [trialEnds] = useState(() => plusDate(trialEndFrom()));

    async function go(action: () => Promise<void>) {
        setBusy(true);
        try {
            // Stripe opens in a new tab; this page stays.
            await action();
        } catch (error) {
            setFailed((current) => ({
                key: (current?.key ?? 0) + 1,
                message:
                    error instanceof Error && error.message
                        ? error.message
                        : 'Something went wrong. Try again.',
            }));
        } finally {
            setBusy(false);
        }
    }

    return (
        <section
            className="feedback-page plus-page saved-collection"
            aria-labelledby="plus-heading"
        >
            <div className="plus-hero">
                <span className="plus-hero-icon" aria-hidden="true">
                    <PlusIcon />
                </span>
                <h1 id="plus-heading">Meal Maker Plus</h1>
                <p>Everything Meal Maker does, without limits.</p>
            </div>

            {plusPreview && (
                <p className="plus-preview-label">Preview: {plusPreview}</p>
            )}
            <PlusFeatureList />
            <button
                type="button"
                className="plus-compare"
                aria-expanded={comparing}
                aria-controls="plus-pricing"
                onClick={toggleCompare}
            >
                Compare Free and Plus
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m6 9 6 6 6-6" />
                </svg>
            </button>
            {comparing && (
                <div
                    ref={pricingRef}
                    id="plus-pricing"
                    className="legal-page plus-pricing"
                >
                    <PricingContent embedded />
                </div>
            )}

            {!known ? (
                // Blank until the membership loads on a new device.
                <div className="plus-pending" />
            ) : isPlus && membership ? (
                <div className="plus-member" data-state={state}>
                    <p className="plus-member-title">{memberTitle(state)}</p>
                    <p className="plus-member-detail">
                        {memberDetail(membership)}
                    </p>
                    <button
                        type="button"
                        className="plus-manage"
                        disabled={busy}
                        onClick={() => void go(openPlusPortal)}
                    >
                        {busy ? (
                            <LoadingSpinner size="small" tone="inherit" />
                        ) : state === 'past-due' ? (
                            'Update Payment'
                        ) : (
                            'Manage Subscription'
                        )}
                    </button>
                </div>
            ) : (
                <div className="plus-plans">
                    {state === 'ended' && membership && (
                        <p className="plus-ended">
                            <strong>
                                Your Plus ended on{' '}
                                {plusDate(membership.currentPeriodEnd)}.
                            </strong>
                        </p>
                    )}
                    <div
                        className="plus-plan-options"
                        role="radiogroup"
                        aria-label="Plan"
                    >
                        <PlanOption
                            plan="yearly"
                            chosen={plan}
                            onChoose={setPlan}
                            name="Yearly"
                            price={planPrice('yearly')}
                            note={`Just ${plusPrice(PLUS_PRICES.yearly / 12)} a month`}
                            badge={`Save ${plusYearlySaving}%`}
                        />
                        <PlanOption
                            plan="monthly"
                            chosen={plan}
                            onChoose={setPlan}
                            name="Monthly"
                            price={planPrice('monthly')}
                        />
                    </div>
                    <button
                        type="button"
                        className="plus-subscribe"
                        disabled={busy}
                        onClick={() => void go(() => startPlusCheckout(plan))}
                    >
                        {busy ? (
                            <LoadingSpinner size="small" tone="inherit" />
                        ) : trial ? (
                            `Try ${PLUS_TRIAL_DAYS} Days Free`
                        ) : state === 'ended' ? (
                            'Rejoin Plus'
                        ) : (
                            'Subscribe'
                        )}
                    </button>
                    <p className="profile-note plus-terms">
                        {trial
                            ? `Free until ${trialEnds}, then ${planPrice(plan)}. `
                            : `${planPrice(plan)}, starting today. `}
                        Cancel anytime. By subscribing, you agree to the{' '}
                        <a href={LEGAL_PATHS.terms}>Terms</a> and{' '}
                        <a href={LEGAL_PATHS.privacy}>Privacy Policy</a>.
                    </p>
                </div>
            )}
            {failed && (
                <ActionToast
                    key={failed.key}
                    placement="floating"
                    message={failed.message}
                    icon="!"
                    onClose={() => setFailed(undefined)}
                />
            )}
        </section>
    );
}

function memberTitle(state: MembershipState) {
    if (state === 'trial' || state === 'trial-cancelled')
        return 'You’re in your free week';
    if (state === 'past-due') return 'Your payment didn’t go through';
    return 'You’re a Plus member';
}

/** The membership in plain words, as Spotify's account page tells it. */
function memberDetail(membership: Membership) {
    const ends = plusDate(membership.currentPeriodEnd);
    switch (membershipState(membership)) {
        case 'past-due':
            return 'Update your card to keep Plus.';
        case 'trial-cancelled':
            return `Plus ends with your free week on ${ends}. You won’t be charged.`;
        case 'cancelled':
            return `Plus ends on ${ends}. You won’t be charged again.`;
        case 'trial':
            return `Your free week ends on ${ends}, then ${planPrice(membership.plan)}.`;
        default:
            return `Renews on ${ends}, ${planPrice(membership.plan)}.`;
    }
}

function PlanOption({
    plan,
    chosen,
    onChoose,
    name,
    price,
    note,
    badge,
}: {
    plan: Plan;
    chosen: Plan;
    onChoose: (plan: Plan) => void;
    name: string;
    price: string;
    note?: string;
    badge?: string;
}) {
    const checked = plan === chosen;
    return (
        <button
            type="button"
            role="radio"
            aria-checked={checked}
            className="plus-plan"
            onClick={() => onChoose(plan)}
        >
            <span className="plus-plan-check" aria-hidden="true" />
            <span className="plus-plan-text">
                <strong>{name}</strong>
                <span>{price}</span>
                {note && <span className="plus-plan-note">{note}</span>}
            </span>
            {badge && <span className="plus-plan-badge">{badge}</span>}
        </button>
    );
}
