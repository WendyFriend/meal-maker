import { PLUS_TRIAL_DAYS } from './plus';
import { PlusIcon } from './PlusFeatures';
import './Plus.css';

/**
 * A short card over a Plus feature (Weekly Report) for people without
 * Plus, while their own report shows softly behind it.
 */
export default function PlusLock({ onOpenPlus }: { onOpenPlus?: () => void }) {
    return (
        <div className="plus-lock">
            <span className="plus-hero-icon" aria-hidden="true">
                <PlusIcon />
            </span>
            <p className="plus-lock-title">Weekly Report is part of Plus</p>
            <p className="plus-lock-text">
                See your week’s calories and macros at a glance, with unlimited
                meals, scans and photos.
            </p>
            {onOpenPlus && (
                <button
                    type="button"
                    className="plus-subscribe"
                    onClick={onOpenPlus}
                >
                    Try {PLUS_TRIAL_DAYS} Days Free
                </button>
            )}
        </div>
    );
}
