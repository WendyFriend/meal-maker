import { PLUS_PATH } from '../navigation/pages';
import {
    FREE_PER_WEEK,
    PLUS_PRICES,
    PLUS_TRIAL_DAYS,
    plusPrice,
    plusYearlySaving,
} from '../plus/plus';
import { PlusFeatureList, Tick } from '../plus/PlusFeatures';

const FREE = [
    'My Diary, recipes and foods, as many as you like',
    `${FREE_PER_WEEK.meal} meal plans a week`,
    `${FREE_PER_WEEK.scan} photo and label scans a week`,
    'One photo per recipe or food',
    'Share recipes and days with anyone',
];

/** Free and Plus side by side, so what Plus adds stands out. */
const COMPARE: [string, string, string][] = [
    ['My Diary, recipes and foods', 'Unlimited', 'Unlimited'],
    ['Meal plans', `${FREE_PER_WEEK.meal} a week`, 'Unlimited'],
    ['Photo and label scans', `${FREE_PER_WEEK.scan} a week`, 'Unlimited'],
    ['Weekly Report', '', 'Included'],
    ['Photos per recipe or food', 'One', 'Unlimited'],
    ['Share recipes and days', 'Included', 'Included'],
];

/**
 * The public Pricing page (/pricing), as Spotify's Premium and ElevenLabs'
 * pricing pages: Free and Plus side by side, what each includes, one coral button (a free week first), a
 * comparison table, then the questions people ask.
 */
export default function PricingContent({
    embedded = false,
}: {
    /**
     * Inside the Plus page (Compare Free and Plus): the plans and table
     * only, without the lead, the plans' buttons (the page has its own) or
     * the questions.
     */
    embedded?: boolean;
}) {
    return (
        <>
            {!embedded && (
                <p className="legal-lead">
                    Start free. Try Plus free for {PLUS_TRIAL_DAYS} days, and
                    cancel anytime.
                </p>
            )}

            <div className="pricing-plans">
                <section className="pricing-plan" aria-labelledby="plan-free">
                    <h2 id="plan-free">Free</h2>
                    <p className="pricing-price">
                        <strong>US$0</strong>
                    </p>
                    <p className="pricing-note">For getting started.</p>
                    {!embedded && (
                        <a className="pricing-button" href="/">
                            Get started
                        </a>
                    )}
                    <ul>
                        {FREE.map((item) => (
                            <li key={item}>
                                <Tick />
                                {item}
                            </li>
                        ))}
                    </ul>
                </section>

                <section
                    className="pricing-plan pricing-plan-plus"
                    aria-labelledby="plan-plus"
                >
                    <h2 id="plan-plus">
                        Plus
                        <span className="pricing-badge">
                            {PLUS_TRIAL_DAYS} days free
                        </span>
                    </h2>
                    <p className="pricing-price">
                        <strong>{plusPrice(PLUS_PRICES.monthly)}</strong> a
                        month
                    </p>
                    <p className="pricing-note">
                        Or {plusPrice(PLUS_PRICES.yearly)} a year, and save{' '}
                        {plusYearlySaving}%.
                    </p>
                    {!embedded && (
                        <a
                            className="pricing-button pricing-button-plus"
                            href={PLUS_PATH}
                        >
                            Try {PLUS_TRIAL_DAYS} days free
                        </a>
                    )}
                    <p className="pricing-includes">
                        Everything in Free, plus:
                    </p>
                    <PlusFeatureList className="pricing-plus-features" />
                </section>
            </div>

            <h2>Compare plans</h2>
            <table className="pricing-compare">
                <thead>
                    <tr>
                        <td />
                        <th scope="col">Free</th>
                        <th scope="col" className="pricing-compare-plus">
                            Plus
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {COMPARE.map(([feature, free, plus]) => (
                        <tr key={feature}>
                            <th scope="row">{feature}</th>
                            <td>
                                {free || (
                                    <span aria-label="Not included">–</span>
                                )}
                            </td>
                            <td className="pricing-compare-plus">
                                {plus === free ? plus : <strong>{plus}</strong>}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>

            {!embedded && <PricingQuestions />}
        </>
    );
}

/** The questions people ask, on the Pricing page only. */
function PricingQuestions() {
    return (
        <>
            <h2>Questions</h2>
            <h3>How does the free week work?</h3>
            <p>
                Your first Plus subscription is free for {PLUS_TRIAL_DAYS} days.
                Cancel before it ends and you pay nothing; otherwise your plan
                starts when it ends.
            </p>
            <h3>Will you remind me before my free week ends?</h3>
            <p>
                Yes. Meal Maker reminds you two days before, and Profile › Meal
                Maker Plus always shows the date. Cancel during the free week
                and you keep Plus until it ends, without being charged.
            </p>
            <h3>Can I cancel anytime?</h3>
            <p>
                Yes, in Profile › Meal Maker Plus › Manage Subscription. You
                keep Plus until the end of the period you’ve paid for.
            </p>
            <h3>Can I switch between monthly and yearly?</h3>
            <p>
                Yes, in the same place. Switching to yearly happens at once;
                switching to monthly happens when your year ends.
            </p>
            <h3>What happens to my things if I stop Plus?</h3>
            <p>
                Nothing is deleted. Your diary, recipes, foods and photos all
                stay; the free weekly limits simply apply again. Rejoin anytime
                and it all works as before.
            </p>
            <h3>What currency are the prices in?</h3>
            <p>
                US dollars. Your bank converts them if your card is in another
                currency.
            </p>
        </>
    );
}
