import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
    user: { id: 'user-1' } as { id: string } | undefined,
    status: null as string | null,
    used: 0,
    inserted: [] as object[],
    model: 'plus' as 'plus' | 'donations',
}));

vi.mock('./paymentModel.ts', () => ({
    paymentModel: vi.fn(async () => db.model),
}));

vi.mock('./account.ts', () => ({
    userOf: vi.fn(async (authorization?: string) =>
        authorization ? db.user : undefined,
    ),
    admin: () => ({
        from: (table: string) => {
            if (table === 'memberships') {
                const query = {
                    select: () => query,
                    eq: () => query,
                    maybeSingle: async () => ({
                        data: db.status ? { status: db.status } : null,
                        error: null,
                    }),
                };
                return query;
            }
            const query = {
                select: () => query,
                eq: () => query,
                gte: async () => ({ count: db.used, error: null }),
                insert: async (row: object) => {
                    db.inserted.push(row);
                    return { error: null };
                },
            };
            return query;
        },
    }),
}));

const { withAllowance } = await import('./allowance.ts');

const ok = async () => ({ status: 200, body: { done: true } });

beforeEach(() => {
    db.model = 'plus';
    db.status = null;
    db.used = 0;
    db.inserted = [];
});

describe('withAllowance', () => {
    it('neither limits nor counts anyone on donations', async () => {
        db.model = 'donations';
        db.used = 99;
        await expect(withAllowance('meal', 'Bearer t', ok)).resolves.toEqual({
            status: 200,
            body: { done: true },
        });
        expect(db.inserted).toEqual([]);
    });

    it('counts a free account’s use on the account once it worked', async () => {
        await expect(withAllowance('scan', 'Bearer t', ok)).resolves.toEqual({
            status: 200,
            body: { done: true },
        });
        expect(db.inserted).toEqual([{ user_id: 'user-1', kind: 'scan' }]);
    });

    it('refuses once this week’s free uses are gone', async () => {
        db.used = 5;
        const run = vi.fn(ok);
        const result = await withAllowance('meal', 'Bearer t', run);
        expect(result.status).toBe(402);
        expect(result.body).toMatchObject({ plusLimit: 'meal' });
        expect(run).not.toHaveBeenCalled();
        expect(db.inserted).toEqual([]);
    });

    it('never limits or counts a Plus member', async () => {
        db.status = 'trialing';
        db.used = 50;
        await expect(withAllowance('meal', 'Bearer t', ok)).resolves.toEqual({
            status: 200,
            body: { done: true },
        });
        expect(db.inserted).toEqual([]);
    });

    it('doesn’t count a use that failed, or a guest’s', async () => {
        await withAllowance('scan', 'Bearer t', async () => ({
            status: 502,
            body: {},
        }));
        await withAllowance('scan', undefined, ok);
        expect(db.inserted).toEqual([]);
    });
});
