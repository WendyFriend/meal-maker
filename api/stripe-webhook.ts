import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleStripeWebhook } from '../server/billing/billing.js';

// Stripe signs the exact bytes it sends, so the body is read raw.
export const config = { api: { bodyParser: false } };

async function rawBody(req: VercelRequest) {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(Buffer.from(chunk as Buffer));
    return Buffer.concat(chunks);
}

/** Stripe's webhook for Meal Maker Plus subscriptions. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'POST') {
        res.status(405).json({ message: 'Method not allowed' });
        return;
    }
    const result = await handleStripeWebhook(
        await rawBody(req),
        req.headers['stripe-signature'],
    );
    res.status(result.status).json(result.body);
}
