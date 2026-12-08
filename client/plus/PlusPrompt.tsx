import SlidingSheet from '../components/SlidingSheet';
import { ActionSheetHeading } from '../components/ActionSheet';
import {
    FREE_PER_WEEK,
    PLUS_TRIAL_DAYS,
    allowanceReturns,
    type PlusFeature,
} from './plus';
import { PlusIcon } from './PlusFeatures';
import './Plus.css';

const TITLES: Record<PlusFeature, string> = {
    meal: `You’ve made your ${FREE_PER_WEEK.meal} free meals this week`,
    scan: `You’ve used your ${FREE_PER_WEEK.scan} free scans this week`,
    photos: 'Add more photos with Plus',
};

/** When a used-up allowance comes back, as "on Tuesday". */
function returnsOn(feature: PlusFeature) {
    if (feature === 'photos') return undefined;
    const when = allowanceReturns(feature);
    return when?.toLocaleDateString('en-AU', { weekday: 'long' });
}

/**
 * The gentle note shown when a free allowance runs out or a Plus feature is
 * tried: what happened, when free uses come back, and one button to Plus
 * (for a guest, to a free account). Closing it is always fine.
 */
export default function PlusPrompt({
    feature,
    guest = false,
    onOpenPlus,
    onClose,
}: {
    feature: PlusFeature;
    guest?: boolean;
    onOpenPlus: () => void;
    onClose: () => void;
}) {
    const day = returnsOn(feature);
    return (
        <SlidingSheet
            className="action-sheet plus-prompt"
            labelledBy="plus-prompt-title"
            onClose={onClose}
            header={
                <ActionSheetHeading
                    id="plus-prompt-title"
                    title="Meal Maker Plus"
                    closeLabel="Close"
                    onClose={onClose}
                />
            }
        >
            <div className="plus-prompt-body">
                <span className="plus-hero-icon" aria-hidden="true">
                    <PlusIcon />
                </span>
                <p className="plus-lock-title">{TITLES[feature]}</p>
                <p className="plus-lock-text">
                    {guest
                        ? 'Create a free account to keep going.'
                        : `Plus gives you unlimited meals, scans and photos, and your Weekly Report.${day ? ` Or your free ones come back on ${day}.` : ''}`}
                </p>
                <button
                    type="button"
                    className="plus-subscribe"
                    onClick={() => {
                        onClose();
                        onOpenPlus();
                    }}
                >
                    {guest
                        ? 'Sign Up Free'
                        : `Try ${PLUS_TRIAL_DAYS} Days Free`}
                </button>
            </div>
        </SlidingSheet>
    );
}
