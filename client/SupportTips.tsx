import { SUPPORT_LINKS } from './support';
import './SupportMealMaker.css';

/**
 * The tip jar's amounts as a row of tiles, as donation forms offer a few
 * set amounts, one marked Suggested; one tap opens its Stripe checkout in a
 * new tab. Also on the public Pricing page while Meal Maker runs on
 * donations.
 */
export function SupportTips() {
    return (
        <ul className="support-tips">
            {SUPPORT_LINKS.map(({ amount, url, suggested }) => (
                <li key={amount}>
                    <a
                        className="support-tip"
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Tip US$${amount}${suggested ? ', suggested' : ''}`}
                        data-suggested={suggested || undefined}
                    >
                        {suggested && (
                            <span
                                className="support-tip-suggested"
                                aria-hidden="true"
                            >
                                Suggested
                            </span>
                        )}
                        ${amount}
                    </a>
                </li>
            ))}
        </ul>
    );
}
