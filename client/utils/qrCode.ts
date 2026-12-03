/**
 * A link's QR code as a PNG data URL, in the app's ink on white. The
 * encoder is loaded only when one is first asked for.
 */
export async function qrCodeDataUrl(text: string, width = 384) {
    const { toDataURL } = await import('qrcode');
    return toDataURL(text, {
        width,
        margin: 1,
        color: { dark: '#1c2623', light: '#ffffff' },
    });
}
