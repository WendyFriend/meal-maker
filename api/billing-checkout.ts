import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCheckout, siteOrigin } from '../server/billing/billing.js';

/** Starts Stripe Checkout for Meal Maker Plus. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'POST') {
        res.status(405).json({ message: 'Method not allowed' });
        return;
    }
    const result = await handleCheckout(
        req.headers.authorization,
        req.body,
        siteOrigin(req.headers),
    );
    res.status(result.status).json(result.body);
}
