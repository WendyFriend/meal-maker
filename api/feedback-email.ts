import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleFeedbackEmail } from '../server/feedback/feedbackEmail.js';

/** Called by a Supabase Database Webhook on each new feedback row. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'POST') {
        res.status(405).json({ message: 'Method not allowed' });
        return;
    }
    try {
        const result = await handleFeedbackEmail(
            req.headers['x-webhook-secret'],
            req.body,
        );
        res.status(result.status).json(result.body);
    } catch (error) {
        console.error('Feedback email failed:', error);
        res.status(500).json({ message: 'Could not send the email.' });
    }
}
