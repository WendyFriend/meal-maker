import { useCloseTransition } from '../hooks/useCloseTransition';
import { useModalDialog } from '../hooks/useModalDialog';
import { membershipState, plusDate, usePlus } from './plus';
import { PlusFeatureList, PlusIcon } from './PlusFeatures';
import './Plus.css';

/** Confetti pieces: their colour, where they start and how they fall. */
const CONFETTI = Array.from({ length: 28 }, (_, index) => ({
    colour: ['coral', 'gold', 'blue', 'green'][index % 4],
    left: (index * 37) % 100,
    delay: (index % 7) * 90,
    drift: ((index * 53) % 120) - 60,
    spin: 180 + ((index * 71) % 360),
    round: index % 3 === 0,
}));

/**
 * The celebration after Checkout, over the whole window: confetti, a
 * cheerful welcome, the free week's end (or a thank-you), everything Plus
 * now gives them, and one button into the app. Esc closes it too.
 */
export default function PlusWelcome({
    onStart,
    onClose,
}: {
    onStart: () => void;
    onClose: () => void;
}) {
    const panelRef = useModalDialog();
    const close = useCloseTransition(panelRef);
    const { membership } = usePlus();
    const trialEnds =
        membershipState(membership) === 'trial'
            ? plusDate(membership?.currentPeriodEnd) || undefined
            : undefined;

    return (
        <dialog
            ref={panelRef}
            className="plus-welcome"
            aria-labelledby="plus-welcome-title"
            onCancel={(event) => {
                event.preventDefault();
                close(onClose);
            }}
        >
            <div className="plus-confetti" aria-hidden="true">
                {CONFETTI.map((piece, index) => (
                    <span
                        key={index}
                        data-colour={piece.colour}
                        data-round={piece.round || undefined}
                        style={{
                            left: `${piece.left}%`,
                            animationDelay: `${piece.delay}ms`,
                            ['--drift' as string]: `${piece.drift}px`,
                            ['--spin' as string]: `${piece.spin}deg`,
                        }}
                    />
                ))}
            </div>
            <div className="plus-welcome-body">
                <span className="plus-hero-icon plus-welcome-icon">
                    <PlusIcon />
                </span>
                <h1 id="plus-welcome-title">You’re Plus now!</h1>
                <p className="plus-welcome-lead">
                    {trialEnds
                        ? `Your free week runs until ${trialEnds}.`
                        : 'Thank you for supporting Meal Maker.'}
                </p>
                <p className="plus-welcome-heading">What you’ve unlocked</p>
                <PlusFeatureList className="plus-features plus-welcome-features" />
                <button
                    type="button"
                    className="plus-subscribe plus-welcome-start"
                    onClick={() => close(onStart)}
                >
                    Start cooking
                </button>
            </div>
        </dialog>
    );
}
