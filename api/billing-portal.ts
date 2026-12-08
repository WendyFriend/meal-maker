import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handlePortal, siteOrigin } from '../server/billing/billing.js';

/** Opens Stripe's customer portal for a Plus member. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'POST') {
        res.status(405).json({ message: 'Method not allowed' });
        return;
    }
    const result = await handlePortal(
        req.headers.authorization,
        siteOrigin(req.headers),
    );
    res.status(result.status).json(result.body);
}
