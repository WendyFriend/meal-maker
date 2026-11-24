import { expect, it, vi } from 'vitest';
import { photoColumns, photosOf } from './photoService';

vi.mock('../lib/supabase', () => ({ supabase: {} }));

it('writes captions only when the set has them, dropping empty and stale ones', () => {
    expect(photoColumns({ photoUrl: 'a', photoUrls: ['a'] })).toEqual({
        photo_url: 'a',
        photo_urls: ['a'],
    });
    expect(
        photoColumns({
            photoUrl: 'a',
            photoUrls: ['a', 'b'],
            photoCaptions: { a: 'Brunch', b: ' ', gone: 'Old' },
        }),
    ).toEqual({
        photo_url: 'a',
        photo_urls: ['a', 'b'],
        photo_captions: { a: 'Brunch' },
    });
    expect(
        photoColumns({ photoUrl: 'a', photoUrls: ['a'], photoCaptions: {} }),
    ).toMatchObject({ photo_captions: null });
});

it('reads captions back with the photos', () => {
    expect(
        photosOf({
            photo_url: 'a',
            photo_urls: ['a'],
            photo_captions: { a: 'Brunch' },
        }),
    ).toEqual({
        photoUrl: 'a',
        photoUrls: ['a'],
        photoCaptions: { a: 'Brunch' },
    });
    expect(photosOf({ photo_url: 'a', photo_captions: null })).toEqual({
        photoUrl: 'a',
        photoUrls: ['a'],
    });
});
