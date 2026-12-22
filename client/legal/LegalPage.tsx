import { useEffect, type ReactNode } from 'react';
import Brand from '../components/Brand';
import { FEEDBACK_PATH, SUPPORT_MEAL_MAKER_PATH } from '../navigation/pages';
import {
    loadPaymentModel,
    PLUS_TRIAL_DAYS,
    usePaymentModel,
} from '../plus/plus';
import { SupportTips } from '../SupportTips';
import PricingContent from './PricingContent';
import { LEGAL_PATHS, SUPPORT_EMAIL, type LegalPageKind } from './legalPaths';
import '../App.css';
import './LegalPage.css';

/** When Privacy and Terms last changed, for each payment model's wording. */
const UPDATED = { plus: '6 December 2026', donations: '21 December 2026' };

const TITLES: Record<LegalPageKind, string> = {
    pricing: 'Pricing',
    support: 'Help & Support',
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
};

/** USDA's food database, credited as it asks. */
const Usda = () => (
    <a href="https://fdc.nal.usda.gov/" target="_blank" rel="noreferrer">
        USDA FoodData Central
    </a>
);

const Email = () => <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;

/**
 * Meal Maker's public pages (/pricing, /support, /privacy, /terms), open to
 * anyone without an account: what Stripe and app stores link to. A plain
 * reading column under the brand, with all four linked at the end.
 */
export default function LegalPage({ kind }: { kind: LegalPageKind }) {
    // Worded for how Meal Maker is paid for now: donations or Plus.
    const plusOn = usePaymentModel() === 'plus';
    useEffect(() => void loadPaymentModel(), []);
    return (
        <div className="app legal-app">
            <header className="page-header page-header-meal-maker">
                <div className="page-header-inner">
                    <a
                        href="/"
                        className="legal-brand-link"
                        aria-label="Meal Maker"
                    >
                        <Brand className="page-header-brand" />
                    </a>
                </div>
            </header>
            <div className="page-transition">
                <main className="page-content legal-page">
                    <article>
                        <h1>{TITLES[kind]}</h1>
                        {(kind === 'privacy' || kind === 'terms') && (
                            <p className="legal-updated">
                                Last updated{' '}
                                {UPDATED[plusOn ? 'plus' : 'donations']}
                            </p>
                        )}
                        {content(plusOn)[kind]}
                    </article>
                    <footer className="legal-footer">
                        <nav aria-label="Meal Maker">
                            {(Object.keys(LEGAL_PATHS) as LegalPageKind[]).map(
                                (page) => (
                                    <a
                                        key={page}
                                        href={LEGAL_PATHS[page]}
                                        aria-current={
                                            page === kind ? 'page' : undefined
                                        }
                                    >
                                        {TITLES[page]}
                                    </a>
                                ),
                            )}
                        </nav>
                        <p>© {new Date().getFullYear()} Meal Maker</p>
                    </footer>
                </main>
            </div>
        </div>
    );
}

const content = (plusOn: boolean): Record<LegalPageKind, ReactNode> => ({
    pricing: plusOn ? (
        <PricingContent />
    ) : (
        <>
            <p className="legal-lead">
                Meal Maker is free. Everything in it, for everyone: meal plans,
                photo and label scans, photos and Weekly Report.
            </p>
            <h2>Support Meal Maker</h2>
            <p>
                If it helps you, a tip keeps it free, paying for the servers and
                nutrition data behind it. Tips are optional and don’t change
                what you get.
            </p>
            <SupportTips />
        </>
    ),

    support: (
        <>
            <p className="legal-lead">
                We read every message and usually reply within a day or two.
            </p>
            <div className="legal-contact">
                <a className="legal-contact-primary" href={FEEDBACK_PATH}>
                    Send Feedback
                </a>
                <p>
                    In the app, no account needed. You can also email us at{' '}
                    <Email />.
                </p>
            </div>

            <h2>Common questions</h2>
            {plusOn ? (
                <>
                    <h3>How do I cancel Meal Maker Plus?</h3>
                    <p>
                        Go to Profile › Meal Maker Plus › Manage Subscription
                        and choose Cancel. You keep Plus until the end of the
                        period you’ve paid for, and you won’t be charged again.
                    </p>
                    <h3>How do I change my plan or card?</h3>
                    <p>
                        Also in Profile › Meal Maker Plus › Manage Subscription,
                        where you can switch between monthly and yearly or
                        update your card.
                    </p>
                </>
            ) : (
                <>
                    <h3>Is Meal Maker free?</h3>
                    <p>
                        Yes, all of it. If you’d like to help, Profile › Support
                        Meal Maker has a tip jar. Tips are one-off, so nothing
                        renews.
                    </p>
                </>
            )}
            <h3>I was charged and didn’t expect it</h3>
            <p>
                Email us at <Email /> with the email address on your account and
                we’ll sort it out.
            </p>
            <h3>How do I delete my account?</h3>
            <p>
                Go to Profile › Delete Account. This removes your account and
                everything in it, including your photos.
                {plusOn &&
                    ' If you have Plus, cancel it first so you aren’t charged again.'}
            </p>
            <h3>Are the nutrition numbers exact?</h3>
            <p>
                They’re estimates. Most come from <Usda />, the rest from photos
                and labels you scan. If something looks wrong, tap the ? beside
                a food’s name to search again, scan its label or correct the
                numbers.
            </p>
            <h3>Where do the food pictures come from?</h3>
            <p>
                They’re illustrations made for Meal Maker, to help you spot a
                food at a glance. They aren’t photos of the actual product.
            </p>
        </>
    ),

    privacy: (
        <>
            <p className="legal-lead">
                Meal Maker is a small, independent app. We collect only what it
                needs to work, we never sell your data, and we show no ads.
            </p>

            <h2>What we keep</h2>
            <ul>
                <li>
                    <strong>Your account:</strong> your email address and, if
                    you sign in with Google, the name Google shares.
                </li>
                <li>
                    <strong>What you add:</strong> your diary, recipes, foods,
                    notes, photos and captions, and your settings.
                </li>
                <li>
                    <strong>Feedback:</strong> the message and photos you send,
                    with your email address and the app’s version, so we can
                    reply.
                </li>
                {plusOn ? (
                    <li>
                        <strong>Meal Maker Plus:</strong> your plan, its status
                        and renewal date, and how many free meals and scans
                        you’ve used this week. Your card details go to our
                        payment provider and never reach us.
                    </li>
                ) : (
                    <li>
                        <strong>Tips:</strong> if you chip in, our payment
                        provider tells us the amount and the email address you
                        gave. Your card details go to them and never reach us.
                    </li>
                )}
                <li>
                    <strong>Visits:</strong> anonymous page counts, with no
                    cookies and nothing that identifies you.
                </li>
            </ul>
            <p>
                Some things stay only on your device, such as an unsaved recipe
                draft{plusOn && ' and, before you sign in, your free uses'}.
            </p>

            <h2>How we use it</h2>
            <p>
                Only to run Meal Maker: to save and show your things on your
                devices, work out nutrition, make meal plans, answer your
                feedback and{' '}
                {plusOn ? 'manage your subscription' : 'thank you for tips'}. We
                don’t use it for advertising and don’t sell or rent it to
                anyone.
            </p>

            <h2>Who helps us run it</h2>
            <p>
                We use a few trusted service providers to run Meal Maker: to
                host the app, store your data, work out nutrition and read the
                photos and labels you scan, take payments and deliver your
                feedback. They handle your information only to provide that
                service to us, and not for their own purposes. Some of them are
                based outside Australia, including in the United States, so your
                information may be stored or processed there.
            </p>

            <h2>Photos and shared links</h2>
            <p>
                Your photos are stored at long, unguessable addresses so the app
                can show them quickly. When you share a recipe or a day, anyone
                with that link can see it and its photos, until you delete the
                recipe or your account.
            </p>

            <h2>Your choices</h2>
            <p>
                You can change or delete anything you’ve added at any time.
                Profile › Delete Account removes your account and everything in
                it, including your photos, straight away. To ask what we hold
                about you, or for a copy, email <Email />.
            </p>

            <h2>Security</h2>
            <p>
                Your data travels encrypted, and each account can read only its
                own. No system is perfect, but we work to keep it safe.
            </p>

            <h2>Children</h2>
            <p>
                Meal Maker is not meant for children under 13, and we don’t
                knowingly collect their information.
            </p>

            <h2>Changes</h2>
            <p>
                If we change this policy, we’ll update the date above, and tell
                you in the app if the change is significant.
            </p>

            <h2>Contact</h2>
            <p>
                Questions about your privacy: <Email />.
            </p>
        </>
    ),

    terms: (
        <>
            <p className="legal-lead">
                These terms are the agreement between you and Meal Maker when
                you use the app. By using it, you agree to them.
            </p>

            <h2>Your account</h2>
            <p>
                Keep your sign-in details safe; you’re responsible for what
                happens in your account. You can delete it at any time in
                Profile.
            </p>

            {plusOn ? <PlusTerms /> : <DonationTerms />}

            <h2>Nutrition information</h2>
            <p>
                Nutrition figures and meal plans are estimates for general
                information. They are not medical or dietary advice. Check
                labels, and talk to a doctor or dietitian about allergies,
                medical conditions or special diets.
            </p>
            <p>
                Nutrition data comes from <Usda /> (U.S. Department of
                Agriculture, Agricultural Research Service), which is in the
                public domain. Food pictures are illustrations, not photos of
                the actual product.
            </p>

            <h2>Your content</h2>
            <p>
                What you add stays yours. You let us store, process and show it
                only to run Meal Maker for you, including to anyone you share a
                link with. Only add photos and text you have the right to use.
            </p>

            <h2>Fair use</h2>
            <p>
                Don’t misuse Meal Maker: no breaking or overloading it, getting
                around its limits, reaching other people’s data, or using it for
                anything unlawful. We may suspend accounts that do.
            </p>

            <h2>The service</h2>
            <p>
                We work to keep Meal Maker running well but can’t promise it
                will always be available or error-free, and we may change or
                stop features. As far as the law allows, we aren’t liable for
                indirect losses, and our total liability is limited to what you
                paid us in the 12 months before the claim.
            </p>

            <h2>Changes to these terms</h2>
            <p>
                If we change these terms, we’ll update the date above, and tell
                you in the app if the change is significant. Using Meal Maker
                after that means you accept them.
            </p>

            <h2>Contact</h2>
            <p>
                Questions about these terms: <Email />.
            </p>
        </>
    ),
});

const AustralianConsumerLaw = () => (
    <p>
        Nothing in these terms limits rights you have under the Australian
        Consumer Law or other laws that can’t be excluded.
    </p>
);

/** The Terms' paying part while Meal Maker Plus is offered. */
function PlusTerms() {
    return (
        <>
            <h2>Free and Plus</h2>
            <p>
                Meal Maker is free to use, within weekly limits. Meal Maker Plus
                is a paid subscription that lifts them and adds more. What each
                includes and costs is on our{' '}
                <a href={LEGAL_PATHS.pricing}>Pricing</a> page. We may change
                what each includes; if a change affects what you’ve paid for,
                we’ll tell you first.
            </p>

            <h2>Free trial</h2>
            <p>
                Your first subscription starts with {PLUS_TRIAL_DAYS} days free.
                Cancel before the trial ends and you won’t be charged; otherwise
                your plan starts at the end of the trial.
            </p>

            <h2>Payments and renewal</h2>
            <p>
                Payments are taken by Stripe. Your subscription renews
                automatically each month or year at the then-current price until
                you cancel. If the price changes, we’ll tell you before it
                applies, and you can cancel first.
            </p>

            <h2>Cancelling and refunds</h2>
            <p>
                Cancel any time in Profile › Meal Maker Plus › Manage
                Subscription. You keep Plus until the end of the period you’ve
                paid for. We don’t refund part periods, except where the law
                requires it; if something went wrong, email <Email /> and we’ll
                help.
            </p>
            <AustralianConsumerLaw />
        </>
    );
}

/** The Terms' paying part while Meal Maker runs on donations. */
function DonationTerms() {
    return (
        <>
            <h2>Free, with optional tips</h2>
            <p>
                Meal Maker is free to use. You can chip in with a one-off tip on
                our <a href={SUPPORT_MEAL_MAKER_PATH}>Support Meal Maker</a>{' '}
                page, also in Profile. Tips are voluntary, don’t buy anything
                extra and don’t renew. Payments are taken by Stripe.
            </p>
            <p>
                We don’t refund tips, except where the law requires it; if
                something went wrong, email <Email /> and we’ll help. We may add
                paid features later; if we do, we’ll update these terms and tell
                you first.
            </p>
            <AustralianConsumerLaw />
        </>
    );
}
