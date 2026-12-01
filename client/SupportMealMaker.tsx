import { Chevron } from './SendFeedback';
import { SUPPORT_LINKS } from './support';
import './Profile.css';
import './FeedbackSupport.css';

/**
 * Support Meal Maker (from Profile): a tip jar for the iPhone and Android
 * apps. Like indie apps' tip jars, it is optional and quiet: the app's
 * own icon as on a home screen, one clear
 * message, then a short list of amounts named as backer levels, one row each
 * with its price on the right (one tap opens its checkout), and Send Feedback
 * for anyone who would rather help with an idea.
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
                <h1 id="support-heading">Want Meal Maker on your phone?</h1>
                <p className="support-message">
                    <span>
                        We’re building the Meal Maker app, and we need your
                        support.
                    </span>
                    <span>Every bit helps, and means a lot to us.</span>
                </p>
            </div>

            <div>
                <p className="support-tips-intro">
                    You’ll be the first to know when it’s out.
                </p>
                <ul className="support-tips">
                    {SUPPORT_LINKS.map(({ amount, label, emoji, url }) => (
                        <li key={amount}>
                            <a
                                className="support-tip"
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <span
                                    className="support-tip-emoji"
                                    aria-hidden="true"
                                >
                                    {emoji}
                                </span>
                                <span className="support-tip-label">
                                    {label}
                                </span>
                                <span className="support-tip-price">
                                    ${amount}
                                </span>
                            </a>
                        </li>
                    ))}
                </ul>
                <p className="profile-note">Secure checkout by Stripe.</p>
            </div>

            {onOpenFeedback && (
                <button
                    type="button"
                    className="feedback-cross-link"
                    onClick={onOpenFeedback}
                >
                    <span>
                        <strong>Not ready to chip in?</strong>
                        Ideas help just as much.
                    </span>
                    <Chevron />
                </button>
            )}
        </section>
    );
}
