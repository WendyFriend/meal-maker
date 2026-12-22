import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useAuth } from './auth/useAuth';
import ActionToast from './components/ActionToast';
import { successToastColors } from './components/actionToastColors';
import LoadingSpinner from './components/LoadingSpinner';
import { ActionSheetIcon } from './components/ActionSheet';
import { MAX_FEEDBACK_PHOTOS, sendFeedback } from './services/feedbackService';
import { preparePhoto, uploadPhoto } from './services/photoService';
import './Profile.css';
import './FeedbackSupport.css';

/**
 * Send Feedback (from Profile): one short question and a roomy box for
 * whatever is on their mind, as in-app feedback that people actually send:
 * short, specific, and thanked. Photos (a screenshot of a problem) attach
 * from the box's own photo button, as in Mail or a chat: each uploads at
 * once, shown as a small tile with a spinner meanwhile and a ✕, and Send
 * waits for them, then a thank-you.
 */
/** An attached photo: its preview at once, its URL once uploaded. */
type Photo = { preview: string; url?: string };

export default function SendFeedback() {
    const { user } = useAuth();
    // A guest may leave an email to reply to; their photos would need an
    // account's folder, so they send words only.
    const [guestEmail, setGuestEmail] = useState('');
    const email = user?.email ?? guestEmail.trim();
    const [message, setMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [sent, setSent] = useState(false);
    const [failed, setFailed] = useState<{ key: number; message: string }>();
    const [photos, setPhotos] = useState<Photo[]>([]);
    const fileInput = useRef<HTMLInputElement>(null);
    const uploading = photos.some((photo) => !photo.url);

    function fail(message: string) {
        setFailed((current) => ({ key: (current?.key ?? 0) + 1, message }));
    }

    async function addPhotos(event: ChangeEvent<HTMLInputElement>) {
        const room = MAX_FEEDBACK_PHOTOS - photos.length;
        const files = [...(event.target.files ?? [])].slice(0, room);
        // Picking the same photo again must still fire.
        event.target.value = '';
        if (!files.length) return;
        let prepared: Blob[];
        try {
            prepared = await Promise.all(files.map(preparePhoto));
        } catch {
            fail('Could not read that photo. Please try another.');
            return;
        }
        const added = prepared.map((blob) => ({
            preview: URL.createObjectURL(blob),
            blob,
        }));
        setPhotos((current) => [
            ...current,
            ...added.map(({ preview }) => ({ preview })),
        ]);
        await Promise.all(
            added.map(async ({ preview, blob }) => {
                try {
                    const url = await uploadPhoto(blob);
                    setPhotos((current) =>
                        current.map((photo) =>
                            photo.preview === preview
                                ? { ...photo, url }
                                : photo,
                        ),
                    );
                } catch {
                    removePhoto(preview);
                    fail('Could not add that photo. Please try again.');
                }
            }),
        );
    }

    function removePhoto(preview: string) {
        setPhotos((current) =>
            current.filter((photo) => photo.preview !== preview),
        );
        // After the tile that showed it is gone.
        setTimeout(() => URL.revokeObjectURL(preview));
    }

    async function send(event: FormEvent) {
        event.preventDefault();
        if (!message.trim() || sending || uploading) return;
        setSending(true);
        try {
            await sendFeedback(
                message,
                email,
                photos.flatMap((photo) => (photo.url ? [photo.url] : [])),
            );
            setMessage('');
            photos.forEach((photo) => removePhoto(photo.preview));
            setSent(true);
        } catch {
            // The message and photos stay, to send again.
            fail('Could not send your feedback. Please try again.');
        } finally {
            setSending(false);
        }
    }

    return (
        <section
            className="feedback-page saved-collection"
            aria-labelledby="send-feedback-heading"
        >
            <header className="saved-collection-intro">
                <div className="saved-collection-title">
                    <h1 id="send-feedback-heading">Send Feedback</h1>
                </div>
            </header>

            {sent ? (
                <div className="feedback-thanks" role="status">
                    <span className="feedback-hero-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24">
                            <path d="m5 12.5 4.5 4.5L19 7.5" />
                        </svg>
                    </span>
                    <h2>Thank you!</h2>
                    <p>
                        We read every message. Ideas like yours decide what we
                        build next.
                    </p>
                    <button
                        type="button"
                        className="feedback-text-button"
                        onClick={() => setSent(false)}
                    >
                        Send another
                    </button>
                </div>
            ) : (
                <form className="feedback-form" onSubmit={send}>
                    <p className="feedback-lead">
                        What would make Meal Maker better for you?
                    </p>
                    <div className="feedback-card">
                        <textarea
                            className="feedback-message"
                            rows={8}
                            maxLength={5000}
                            value={message}
                            placeholder="Ideas, problems, anything on your mind…"
                            aria-label="Your feedback"
                            aria-describedby="feedback-note"
                            onChange={(event) => setMessage(event.target.value)}
                        />
                        {photos.length > 0 && (
                            <ul className="feedback-photos">
                                {photos.map(({ preview, url }, index) => (
                                    <li
                                        key={preview}
                                        className="feedback-photo"
                                    >
                                        <img src={preview} alt="" />
                                        {!url && (
                                            <span className="feedback-photo-busy">
                                                <LoadingSpinner size="small" />
                                            </span>
                                        )}
                                        <button
                                            type="button"
                                            className="feedback-photo-remove"
                                            aria-label={`Remove photo ${index + 1}`}
                                            title="Remove photo"
                                            onClick={() => removePhoto(preview)}
                                        >
                                            <svg
                                                viewBox="0 0 24 24"
                                                aria-hidden="true"
                                            >
                                                <path d="M7 7l10 10M17 7 7 17" />
                                            </svg>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {user && (
                            <div className="feedback-card-bar">
                                <button
                                    type="button"
                                    className="feedback-add-photo"
                                    aria-label="Add photos"
                                    title="Add photos"
                                    disabled={
                                        photos.length >= MAX_FEEDBACK_PHOTOS
                                    }
                                    onClick={() => fileInput.current?.click()}
                                >
                                    <ActionSheetIcon symbol="photo" />
                                </button>
                            </div>
                        )}
                        <input
                            ref={fileInput}
                            className="photo-picker-input"
                            type="file"
                            accept="image/*"
                            multiple
                            tabIndex={-1}
                            aria-hidden="true"
                            onChange={(event) => void addPhotos(event)}
                        />
                    </div>
                    {!user && (
                        <input
                            className="feedback-email"
                            type="email"
                            autoComplete="email"
                            value={guestEmail}
                            placeholder="Your email, if you'd like a reply"
                            aria-label="Your email (optional)"
                            onChange={(event) =>
                                setGuestEmail(event.target.value)
                            }
                        />
                    )}
                    <p id="feedback-note" className="profile-note">
                        We read every message
                        {user?.email ? ` and may reply to ${user.email}` : ''}.
                    </p>
                    <button
                        type="submit"
                        className="feedback-send"
                        disabled={!message.trim() || sending || uploading}
                        aria-busy={sending || undefined}
                    >
                        {sending ? (
                            <LoadingSpinner size="small" tone="inherit" />
                        ) : (
                            <>
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M21 3 10 14" />
                                    <path d="m21 3-7 18-4-7-7-4 18-7Z" />
                                </svg>
                                Send Feedback
                            </>
                        )}
                    </button>
                </form>
            )}

            {failed && (
                <ActionToast
                    key={failed.key}
                    message={failed.message}
                    placement="floating"
                    colors={successToastColors}
                    onClose={() => setFailed(undefined)}
                />
            )}
        </section>
    );
}
