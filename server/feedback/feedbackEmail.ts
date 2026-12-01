import { timingSafeEqual } from 'node:crypto';

/**
 * Emails each feedback people send to the team. A Supabase Database Webhook
 * on `feedback` inserts posts the new row here with a shared secret header;
 * the email goes out through Resend's HTTP API (no SDK), replying to the
 * sender. Needs RESEND_API_KEY and FEEDBACK_WEBHOOK_SECRET; FEEDBACK_EMAIL_TO
 * and FEEDBACK_EMAIL_FROM are optional.
 */
export const FEEDBACK_INBOX = 'mealmaker.me@gmail.com';
// Resend's shared sender: it may only send to the Resend account's own
// address, so that account is the inbox above until a domain is verified.
const DEFAULT_FROM = 'Meal Maker <onboarding@resend.dev>';

export type FeedbackRecord = {
    id?: string;
    email?: string | null;
    message?: string | null;
    app_version?: string | null;
    photo_urls?: string[] | null;
    created_at?: string | null;
};

type Result = { status: number; body: { message: string } };

const escape = (text: string) =>
    text.replace(
        /[&<>"']/g,
        (char) =>
            ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;',
            })[char]!,
    );

/** The email for one feedback row: subject, text and HTML. */
export function feedbackEmail(record: FeedbackRecord) {
    const message = (record.message ?? '').trim();
    const from = record.email || 'someone without an email';
    const photos = (record.photo_urls ?? []).filter((url) =>
        /^https:\/\//.test(url),
    );
    const firstLine = message.split('\n')[0];
    const subject = `Feedback: ${
        firstLine.length > 60 ? `${firstLine.slice(0, 57)}…` : firstLine
    }`;
    const details = [
        `From: ${from}`,
        record.app_version && `App version: ${record.app_version}`,
        record.created_at && `Sent: ${record.created_at}`,
    ].filter(Boolean) as string[];
    const text = [
        message,
        '',
        ...(photos.length ? ['Photos:', ...photos, ''] : []),
        ...details,
    ].join('\n');
    const html = `<div style="font-family:-apple-system,Segoe UI,sans-serif;font-size:16px;line-height:1.5;color:#244541">
<p style="white-space:pre-wrap;margin:0 0 16px">${escape(message)}</p>
${photos
    .map(
        (url) =>
            `<a href="${escape(url)}"><img src="${escape(url)}" alt="Attached photo" style="max-width:280px;border-radius:10px;margin:0 8px 8px 0"></a>`,
    )
    .join('\n')}
<p style="margin:16px 0 0;color:#78909f;font-size:13px">${details.map(escape).join('<br>')}</p>
</div>`;
    return { subject, text, html };
}

function secretMatches(given: unknown, expected: string) {
    if (typeof given !== 'string') return false;
    const a = Buffer.from(given);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
}

/** Handles the webhook: checks its secret, then sends the email. */
export async function handleFeedbackEmail(
    secret: unknown,
    payload: unknown,
    env: NodeJS.ProcessEnv = process.env,
    send: typeof fetch = fetch,
): Promise<Result> {
    const expected = env.FEEDBACK_WEBHOOK_SECRET;
    const apiKey = env.RESEND_API_KEY;
    if (!expected || !apiKey)
        return { status: 500, body: { message: 'Email is not set up.' } };
    if (!secretMatches(secret, expected))
        return { status: 401, body: { message: 'Unauthorized.' } };
    const { type, table, record } = (payload ?? {}) as {
        type?: string;
        table?: string;
        record?: FeedbackRecord;
    };
    if (type !== 'INSERT' || table !== 'feedback' || !record?.message)
        return { status: 400, body: { message: 'Not a new feedback row.' } };

    const { subject, text, html } = feedbackEmail(record);
    const response = await send('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            from: env.FEEDBACK_EMAIL_FROM || DEFAULT_FROM,
            to: [env.FEEDBACK_EMAIL_TO || FEEDBACK_INBOX],
            ...(record.email ? { reply_to: record.email } : {}),
            subject,
            text,
            html,
        }),
    });
    if (!response.ok) {
        console.error(
            'Feedback email failed:',
            response.status,
            await response.text().catch(() => ''),
        );
        return { status: 502, body: { message: 'Could not send the email.' } };
    }
    return { status: 200, body: { message: 'Sent.' } };
}
