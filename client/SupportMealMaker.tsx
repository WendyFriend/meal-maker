import { SupportTips } from './SupportTips';
import './Profile.css';
import './FeedbackSupport.css';
import './SupportMealMaker.css';

/**
 * Support Meal Maker (from Profile while Meal Maker runs on donations): a
 * plain donation page, as the asks that work are: what it is and what a tip
 * pays for in two short lines, a few set amounts with one suggested,
 * one-off and low-pressure, and Send Feedback for anyone who would rather
 * help with an idea.
 */
export default function SupportMealMaker({
    onOpenFeedback,
}: {
    onOpenFeedback?: () => void;
}) {
    return (
        <section
            className="feedback-page saved-collection"
            aria-labelledby="support-heading"
        >
            <div className="support-hero">
                <img
                    className="support-app-icon"
                    src="/icon-192.png"
                    alt=""
                    width={84}
                    height={84}
                />
                <h1 id="support-heading">Support Meal Maker</h1>
                <p className="support-message">
                    <span>
                        Meal Maker is free, with no ads, and we never sell your
                        data.
                    </span>
                    <span>
                        Tips keep it that way, paying for the servers and
                        nutrition data behind it.
                    </span>
                </p>
            </div>

            <div>
                <SupportTips />
            </div>

            {onOpenFeedback && (
                <button
                    type="button"
                    className="support-feedback-link"
                    onClick={onOpenFeedback}
                >
                    <span>
                        <strong>Not ready to chip in?</strong>
                        Ideas help just as much.
                    </span>
                    <svg
                        className="profile-link-chevron"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                    >
                        <path d="m9 6 6 6-6 6" />
                    </svg>
                </button>
            )}
        </section>
    );
}
