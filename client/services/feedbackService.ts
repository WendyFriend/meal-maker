import { supabase } from '../lib/supabase';
import { APP_VERSION } from '../version';

/** Most photos one message can carry (the table checks it too). */
export const MAX_FEEDBACK_PHOTOS = 6;

/**
 * Sends feedback or a suggestion, with the email to reply to and any
 * uploaded photos (their column is written only when there are some).
 */
export async function sendFeedback(
    message: string,
    email?: string,
    photoUrls: string[] = [],
): Promise<void> {
    const text = message.trim();
    if (!text) throw new Error('Write a message first.');
    // Insert only: people can't read feedback back, so nothing is selected.
    const { error } = await supabase.from('feedback').insert({
        message: text,
        email: email || null,
        app_version: APP_VERSION,
        ...(photoUrls.length ? { photo_urls: photoUrls } : {}),
    });
    if (error) throw error;
}
