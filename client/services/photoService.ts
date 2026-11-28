import type { PhotoSet } from '../../shared/types/types';
import { supabase } from '../lib/supabase';

/** Public bucket from supabase/migrations/202611220001_photos.sql. */
const BUCKET = 'photos';
/** Longest side of a stored photo: sharp on the largest picture we show. */
const MAX_SIDE = 960;

/**
 * Shrinks a picked photo to a JPEG no wider or taller than `MAX_SIDE`,
 * upright (camera rotation applied), so uploads stay small and quick.
 */
export async function preparePhoto(file: Blob): Promise<Blob> {
    const bitmap = await createImageBitmap(file, {
        imageOrientation: 'from-image',
    });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas
        .getContext('2d')
        ?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return new Promise((resolve, reject) =>
        canvas.toBlob(
            (blob) =>
                blob
                    ? resolve(blob)
                    : reject(new Error('Could not read photo')),
            'image/jpeg',
            0.82,
        ),
    );
}

async function userId() {
    const { data } = await supabase.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new Error('Sign in to add photos');
    return id;
}

/** Uploads a photo under the user's folder and returns its public URL. */
export async function uploadPhoto(file: Blob): Promise<string> {
    const path = `${await userId()}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
        contentType: 'image/jpeg',
        // Each path is new, so a photo never changes under its URL.
        cacheControl: '31536000',
    });
    if (error) throw error;
    return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Removes every photo the user uploaded (before deleting the account). */
export async function deleteMyPhotos() {
    const folder = await userId();
    const bucket = supabase.storage.from(BUCKET);
    for (;;) {
        const { data, error } = await bucket.list(folder, { limit: 100 });
        if (error) throw error;
        if (!data?.length) return;
        const { error: removeError } = await bucket.remove(
            data.map(({ name }) => `${folder}/${name}`),
        );
        if (removeError) throw removeError;
    }
}

/** Captions of the set's photos only, without empty ones. */
export function captionsOf(
    photoCaptions: Record<string, string> | undefined | null,
    photoUrls: string[],
) {
    const kept = Object.entries(photoCaptions ?? {}).filter(
        ([url, caption]) => photoUrls.includes(url) && caption.trim(),
    );
    return kept.length ? Object.fromEntries(kept) : undefined;
}

/**
 * The photo columns for a set (no cover or photos clears them). Captions are
 * written only when the set has them (`photoCaptions` present).
 */
export function photoColumns({
    photoUrl,
    photoUrls = [],
    photoCaptions,
}: PhotoSet) {
    return {
        photo_url: photoUrl ?? null,
        photo_urls: photoUrls.length ? photoUrls : null,
        ...(photoCaptions
            ? { photo_captions: captionsOf(photoCaptions, photoUrls) ?? null }
            : {}),
    };
}

/** A row's photos; one saved before there were several is its only one. */
export function photosOf(row: {
    photo_url?: string | null;
    photo_urls?: string[] | null;
    photo_captions?: Record<string, string> | null;
}): PhotoSet {
    const photoUrls = row.photo_urls?.length
        ? row.photo_urls
        : row.photo_url
          ? [row.photo_url]
          : [];
    const photoCaptions = captionsOf(row.photo_captions, photoUrls);
    return {
        ...(row.photo_url ? { photoUrl: row.photo_url } : {}),
        ...(photoUrls.length ? { photoUrls } : {}),
        ...(photoCaptions ? { photoCaptions } : {}),
    };
}

// To Do: make a function to convert Recipe to RecipeRow

/** Uploads new photos and adds them to a set; the first is the cover if none. */
export async function withNewPhotos(
    current: PhotoSet,
    photos: Blob[],
): Promise<PhotoSet> {
    const urls = await Promise.all(photos.map(uploadPhoto));
    return {
        photoUrl: current.photoUrl ?? urls[0],
        photoUrls: [...photoList(current), ...urls],
        ...(current.photoCaptions
            ? { photoCaptions: current.photoCaptions }
            : {}),
    };
}

/** Every photo of a set, the cover included. */
export function photoList({ photoUrl, photoUrls }: PhotoSet) {
    if (photoUrls?.length) return photoUrls;
    return photoUrl ? [photoUrl] : [];
}
