import { expect, it, vi } from 'vitest';
import { feedbackEmail, handleFeedbackEmail } from './feedbackEmail.js';

const env = { FEEDBACK_WEBHOOK_SECRET: 's3cret', RESEND_API_KEY: 'key' };
const insert = {
    type: 'INSERT',
    table: 'feedback',
    record: {
        email: 'me@example.test',
        message: 'Dark mode <please>\nThanks!',
        app_version: '0.7.0',
        photo_urls: ['https://photos.test/1.jpg'],
    },
};

it('builds an escaped email with the photos and details', () => {
    const { subject, text, html } = feedbackEmail(insert.record);
    expect(subject).toBe('Feedback: Dark mode <please>');
    expect(text).toContain('https://photos.test/1.jpg');
    expect(text).toContain('From: me@example.test');
    expect(html).toContain('Dark mode &lt;please&gt;');
    expect(html).toContain('<img src="https://photos.test/1.jpg"');
});

it('sends through Resend to the inbox, replying to the sender', async () => {
    const send = vi.fn(async () => new Response('{}', { status: 200 }));
    const result = await handleFeedbackEmail('s3cret', insert, env, send);
    expect(result.status).toBe(200);
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    const body = JSON.parse(init.body as string);
    expect(body.to).toEqual(['mealmaker.me@gmail.com']);
    expect(body.reply_to).toBe('me@example.test');
});

it('refuses a wrong secret and sends nothing', async () => {
    const send = vi.fn();
    const result = await handleFeedbackEmail('nope', insert, env, send);
    expect(result.status).toBe(401);
    expect(send).not.toHaveBeenCalled();
});
