/** The public pages anyone can open without an account (Stripe, stores). */
export const LEGAL_PATHS = {
    pricing: '/pricing',
    privacy: '/privacy',
    terms: '/terms',
    support: '/support',
} as const;

export type LegalPageKind = keyof typeof LEGAL_PATHS;

export const SUPPORT_EMAIL = 'mealmaker.me@gmail.com';

/** Which public page an address opens, if any. */
export function legalPageFromPath(pathname: string): LegalPageKind | undefined {
    const path = pathname.replace(/\/+$/, '');
    return (Object.keys(LEGAL_PATHS) as LegalPageKind[]).find(
        (kind) => LEGAL_PATHS[kind] === path,
    );
}
