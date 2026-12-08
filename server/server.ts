import { createServer, ServerResponse } from 'node:http';
import type { GenerateMealRequest } from '../shared/types/types.ts';
import { handleGenerateMealRequest } from './meal-generator/handleGenerateMealRequest.ts';
import { handleIngredientNutrition } from './nutrition/handleIngredientNutrition.ts';
import { handleFoodSearch } from './nutrition/handleFoodSearch.ts';
import { handleNutritionLabel } from './nutrition/label/readNutritionLabel.ts';
import { handleIdentifyFood } from './nutrition/photo/identifyFood.ts';
import { handleScanIngredients } from './nutrition/photo/scanIngredients.ts';
import {
    handleCheckout,
    handlePortal,
    handleStripeWebhook,
    siteOrigin,
} from './billing/billing.ts';
import { withAllowance } from './billing/allowance.ts';

const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/api/food-search') {
        try {
            const result = await handleFoodSearch(url.searchParams.get('q'));
            sendJson(res, result.status, result.body);
        } catch (error) {
            console.error('Nutrition Lab food search failed:', error);
            sendJson(res, 502, { message: 'Could not search foods.' });
        }
        return;
    }
    if (req.method === 'POST' && req.url === '/api/ingredient-nutrition') {
        try {
            const input: unknown = JSON.parse(await readRequestBody(req));
            const result = await handleIngredientNutrition(input);
            sendJson(res, result.status, result.body);
        } catch (error) {
            console.error('Ingredient nutrition lookup failed:', error);
            sendJson(res, 500, {
                message: 'Could not load ingredient nutrition.',
            });
        }
        return;
    }
    if (req.method === 'POST' && req.url === '/api/nutrition-label') {
        try {
            const input: unknown = JSON.parse(await readRequestBody(req));
            const result = await withAllowance(
                'scan',
                req.headers.authorization,
                () => handleNutritionLabel(input),
            );
            sendJson(res, result.status, result.body);
        } catch (error) {
            console.error('Nutrition label scan failed:', error);
            sendJson(res, 500, { message: 'Could not read the label.' });
        }
        return;
    }
    if (req.method === 'POST' && req.url === '/api/scan-ingredients') {
        try {
            const input: unknown = JSON.parse(await readRequestBody(req));
            const result = await withAllowance(
                'scan',
                req.headers.authorization,
                () => handleScanIngredients(input),
            );
            sendJson(res, result.status, result.body);
        } catch (error) {
            console.error('Ingredient photo scan failed:', error);
            sendJson(res, 500, { message: 'Could not scan the photo.' });
        }
        return;
    }
    if (req.method === 'POST' && req.url === '/api/identify-food') {
        try {
            const input: unknown = JSON.parse(await readRequestBody(req));
            const result = await withAllowance(
                'scan',
                req.headers.authorization,
                () => handleIdentifyFood(input),
            );
            sendJson(res, result.status, result.body);
        } catch (error) {
            console.error('Food photo identification failed:', error);
            sendJson(res, 500, { message: 'Could not identify the food.' });
        }
        return;
    }
    if (req.method === 'POST' && req.url === '/api/generate-meal') {
        try {
            const body = await readRequestBody(req);
            const input = JSON.parse(body) as GenerateMealRequest;

            const result = await withAllowance(
                'meal',
                req.headers.authorization,
                () => handleGenerateMealRequest(input),
            );

            if ('serverTiming' in result && result.serverTiming)
                res.setHeader('Server-Timing', result.serverTiming);
            sendJson(res, result.status, result.body);
        } catch (error) {
            console.error('server.ts error:', error);

            sendJson(res, 500, {
                message: 'Failed to generate meal',
            });
        }

        return;
    }

    // Meal Maker Plus (see api/billing-*.ts and api/stripe-webhook.ts).
    if (req.method === 'POST' && req.url === '/api/billing-checkout') {
        const result = await handleCheckout(
            req.headers.authorization,
            parseJson(await readRequestBody(req)),
            siteOrigin(req.headers),
        );
        sendJson(res, result.status, result.body);
        return;
    }
    if (req.method === 'POST' && req.url === '/api/billing-portal') {
        const result = await handlePortal(
            req.headers.authorization,
            siteOrigin(req.headers),
        );
        sendJson(res, result.status, result.body);
        return;
    }
    if (req.method === 'POST' && req.url === '/api/stripe-webhook') {
        const result = await handleStripeWebhook(
            await readRequestBody(req),
            req.headers['stripe-signature'],
        );
        sendJson(res, result.status, result.body);
        return;
    }

    sendJson(res, 404, {
        error: 'Not found',
    });
});

server.listen(3001, () => {
    console.log('Server listening on http://localhost:3001');
});

function sendJson(res: ServerResponse, statusCode: number, body: unknown) {
    res.writeHead(statusCode, {
        'Content-Type': 'application/json',
    });

    res.end(JSON.stringify(body));
}

/** A request body as JSON, or null when it isn't (the handler says why). */
function parseJson(body: string): unknown {
    try {
        return JSON.parse(body) as unknown;
    } catch {
        return null;
    }
}

function readRequestBody(req: NodeJS.ReadableStream): Promise<string> {
    return new Promise((resolve, reject) => {
        let body = '';

        req.on('data', (chunk) => {
            body += chunk;
        });

        req.on('end', () => resolve(body));

        req.on('error', reject);
    });
}
