import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import PhotoPicker from './PhotoPicker';

const prepared = new Blob(['jpeg'], { type: 'image/jpeg' });
vi.mock('../services/photoService', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../services/photoService')>()),
    preparePhoto: vi.fn(async () => prepared),
}));

beforeAll(() => {
    HTMLDialogElement.prototype.showModal ??= function (
        this: HTMLDialogElement,
    ) {
        this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
        this.open = false;
    };
});

beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
});

function pickFiles(container: HTMLElement, count = 1) {
    const input = container.querySelector<HTMLInputElement>(
        'input[type="file"][multiple]',
    )!;
    const files = Array.from(
        { length: count },
        (_, index) => new File(['raw'], `bun${index}.heic`),
    );
    fireEvent.change(input, { target: { files } });
}

/** The viewer's and menus' buttons live in native popovers / dialogs. */
function button(text: string) {
    return [...document.querySelectorAll<HTMLButtonElement>('button')].find(
        (element) =>
            element.textContent === text ||
            element.getAttribute('aria-label') === text,
    )!;
}

it('adds several chosen photos at once, shrunk', async () => {
    const actions = { add: vi.fn(async () => undefined), change: vi.fn() };
    const { container } = render(
        <PhotoPicker
            label="recipe"
            photos={{}}
            placeholder={<span>default</span>}
            actions={actions}
        />,
    );
    expect(
        screen.getByRole('button', { name: 'Add recipe photo' }),
    ).toBeInTheDocument();
    await act(async () => pickFiles(container, 3));
    expect(actions.add).toHaveBeenCalledWith([prepared, prepared, prepared]);
});

it('puts the old picture back and says so when saving fails', async () => {
    const actions = {
        add: vi.fn(async () => {
            throw new Error('offline');
        }),
        change: vi.fn(),
    };
    const { container } = render(
        <PhotoPicker
            label="food"
            photos={{}}
            placeholder={<span>default</span>}
            actions={actions}
        />,
    );
    await act(async () => pickFiles(container));
    expect(
        await screen.findByText('Could not save the photo. Please try again.'),
    ).toBeInTheDocument();
    expect(screen.getByText('default')).toBeInTheDocument();
});

it('shows the photos full screen to make another the cover or remove one', async () => {
    const actions = {
        add: vi.fn(),
        change: vi.fn(async () => undefined),
    };
    const photos = {
        photoUrl: 'https://photos/a.jpg',
        photoUrls: ['https://photos/a.jpg', 'https://photos/b.jpg'],
    };
    render(
        <PhotoPicker
            label="recipe"
            photos={photos}
            placeholder={<span>default</span>}
            actions={actions}
        />,
    );
    // The cover, with the count, and the badge to add more.
    expect(
        screen.getByRole('button', { name: 'Add recipe photo' }),
    ).toBeInTheDocument();
    await userEvent.click(
        screen.getByRole('button', { name: 'View recipe photos (2)' }),
    );
    const viewer = document.querySelector('dialog.photo-viewer')!;
    expect(
        [
            ...viewer.querySelectorAll<HTMLImageElement>(
                '.photo-viewer-slide img',
            ),
        ].map((img) => img.src),
    ).toEqual(photos.photoUrls);
    expect(viewer).toHaveTextContent('1 of 2');
    // Every photo at the bottom, the shown one marked.
    const thumbs = viewer.querySelectorAll('.photo-strip-thumb');
    expect([...thumbs].map((thumb) => thumb.ariaLabel)).toEqual([
        'Photo 1, cover',
        'Photo 2',
    ]);
    expect(thumbs[0]).toHaveAttribute('aria-current', 'true');
    // The cover can't be made the cover again.
    expect(button('Cover Photo')).toBeDisabled();

    await userEvent.click(button('Next photo'));
    // jsdom doesn't scroll: tell the viewer it arrived on the second photo.
    const track = viewer.querySelector('.photo-viewer-track')!;
    Object.defineProperty(track, 'clientWidth', { value: 390 });
    track.scrollLeft = 390;
    fireEvent.scroll(track);
    expect(viewer).toHaveTextContent('2 of 2');
    await userEvent.click(button('Make Cover Photo'));
    expect(actions.change).toHaveBeenLastCalledWith({
        photoUrl: 'https://photos/b.jpg',
        photoUrls: photos.photoUrls,
    });

    await userEvent.click(button('Remove photo'));
    await userEvent.click(button('Remove Photo'));
    expect(actions.change).toHaveBeenLastCalledWith({
        photoUrl: 'https://photos/a.jpg',
        photoUrls: ['https://photos/a.jpg'],
    });

    await userEvent.click(button('Close'));
    expect(document.querySelector('dialog.photo-viewer')).toBeNull();
});

it('reorders the photos from the thumbnail strip, keeping the cover', async () => {
    const actions = { add: vi.fn(), change: vi.fn(async () => undefined) };
    const urls = [
        'https://photos/a.jpg',
        'https://photos/b.jpg',
        'https://photos/c.jpg',
    ];
    render(
        <PhotoPicker
            label="recipe"
            photos={{ photoUrl: urls[0], photoUrls: urls }}
            placeholder={<span>default</span>}
            actions={actions}
        />,
    );
    await userEvent.click(
        screen.getByRole('button', { name: 'View recipe photos (3)' }),
    );
    const thumb = (label: string) => button(label);

    // A mouse drags the first thumbnail two places along.
    const first = thumb('Photo 1, cover');
    fireEvent.pointerDown(first, {
        pointerId: 1,
        button: 0,
        clientX: 0,
        pointerType: 'mouse',
    });
    fireEvent.pointerMove(first, {
        pointerId: 1,
        clientX: 60,
        pointerType: 'mouse',
    });
    expect(first).toHaveAttribute('data-lifted');
    fireEvent.pointerMove(first, {
        pointerId: 1,
        clientX: 108,
        pointerType: 'mouse',
    });
    fireEvent.pointerUp(first, {
        pointerId: 1,
        clientX: 108,
        pointerType: 'mouse',
    });
    expect(actions.change).toHaveBeenLastCalledWith({
        photoUrl: urls[0],
        photoUrls: [urls[1], urls[2], urls[0]],
    });
    // The drag's click doesn't jump to the dragged photo.
    fireEvent.click(first);

    // Alt+Arrow moves the focused one.
    fireEvent.keyDown(thumb('Photo 3, cover'), {
        key: 'ArrowLeft',
        altKey: true,
    });
    expect(actions.change).toHaveBeenLastCalledWith({
        photoUrl: urls[0],
        photoUrls: [urls[1], urls[0], urls[2]],
    });
});

it('adds, edits and clears an optional caption in the caption editor', async () => {
    const user = userEvent.setup();
    const actions = { add: vi.fn(), change: vi.fn(async () => undefined) };
    const url = 'https://photos/a.jpg';
    const urls = [url, 'https://photos/b.jpg'];
    const { rerender } = render(
        <PhotoPicker
            label="recipe"
            photos={{ photoUrl: url, photoUrls: urls }}
            placeholder={<span>default</span>}
            actions={actions}
        />,
    );
    await user.click(
        screen.getByRole('button', { name: 'View recipe photos (2)' }),
    );
    // Optional: just a quiet prompt until one is written.
    await user.click(button('Add a caption'));
    const field = () =>
        document.querySelector<HTMLTextAreaElement>('.photo-caption-field');
    // As Instagram's: the photo small beside the field, over the viewer.
    expect(field()).toHaveFocus();
    const editor = field()!.closest('.photo-caption-editor')!;
    expect(editor.querySelector('img')).toHaveAttribute('src', url);
    await user.type(field()!, 'Sunday brunch{Enter}');
    expect(actions.change).toHaveBeenLastCalledWith({
        photoUrl: url,
        photoUrls: urls,
        photoCaptions: { [url]: 'Sunday brunch' },
    });
    expect(field()).toBeNull();
    expect(document.querySelector('.photo-caption-editor')).toBeNull();
    expect(document.querySelector('dialog.photo-viewer')).not.toBeNull();

    rerender(
        <PhotoPicker
            label="recipe"
            photos={{
                photoUrl: url,
                photoUrls: urls,
                photoCaptions: { [url]: 'Sunday brunch' },
            }}
            placeholder={<span>default</span>}
            actions={actions}
        />,
    );
    expect(
        document.querySelector('.photo-viewer-caption-text'),
    ).toHaveTextContent('Sunday brunch');
    // Esc leaves an unchanged caption, without closing the viewer.
    await user.click(button('Edit caption: Sunday brunch'));
    await user.keyboard('{Escape}');
    expect(field()).toBeNull();
    // A changed one is asked about first.
    await user.click(button('Edit caption: Sunday brunch'));
    await user.keyboard('{Backspace}{Escape}');
    expect(field()).toHaveValue('Sunday brunc');
    await user.click(screen.getByText('Discard Changes'));
    expect(actions.change).toHaveBeenCalledTimes(1);
    expect(field()).toBeNull();
    expect(document.querySelector('dialog.photo-viewer')).not.toBeNull();
    // Emptied, it goes.
    await user.click(button('Edit caption: Sunday brunch'));
    await user.clear(field()!);
    await user.keyboard('{Enter}');
    expect(actions.change).toHaveBeenLastCalledWith({
        photoUrl: url,
        photoUrls: urls,
        photoCaptions: {},
    });
});

it('keeps the caption open on a tap elsewhere, with Return a new line on touch screens', async () => {
    const matchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({
        matches: query === '(pointer: coarse)',
        media: query,
        addEventListener() {},
        removeEventListener() {},
    })) as unknown as typeof window.matchMedia;
    try {
        const user = userEvent.setup();
        const actions = { add: vi.fn(), change: vi.fn(async () => undefined) };
        const url = 'https://photos/a.jpg';
        render(
            <PhotoPicker
                label="recipe"
                photos={{ photoUrl: url, photoUrls: [url] }}
                placeholder={<span>default</span>}
                actions={actions}
            />,
        );
        await user.click(
            screen.getByRole('button', { name: 'View recipe photo' }),
        );
        await user.click(button('Add a caption'));
        const field = document.querySelector<HTMLTextAreaElement>(
            '.photo-caption-field',
        )!;
        expect(field).toHaveAttribute('enterkeyhint', 'enter');
        await user.type(field, 'Sunday brunch{Enter}with the buns');
        expect(actions.change).not.toHaveBeenCalled();
        expect(field).toHaveValue('Sunday brunch\nwith the buns');
        // A tap elsewhere only puts the keyboard away; nothing is lost.
        await user.click(document.querySelector('.photo-caption-photo')!);
        expect(field).not.toHaveFocus();
        expect(field).toBeInTheDocument();
        expect(actions.change).not.toHaveBeenCalled();
        // A tap on the space around the caption goes on typing.
        await user.click(document.querySelector('.photo-caption-body')!);
        expect(field).toHaveFocus();
        await user.click(button('Save caption'));
        expect(actions.change).toHaveBeenLastCalledWith({
            photoUrl: url,
            photoUrls: [url],
            photoCaptions: { [url]: 'Sunday brunch\nwith the buns' },
        });
        expect(document.querySelector('dialog.photo-viewer')).not.toBeNull();
    } finally {
        window.matchMedia = matchMedia;
    }
});

it('saves with ✓ and cancels with ✕ in the top bar while writing a caption', async () => {
    const user = userEvent.setup();
    const actions = { add: vi.fn(), change: vi.fn(async () => undefined) };
    const url = 'https://photos/a.jpg';
    const urls = [url, 'https://photos/b.jpg'];
    render(
        <PhotoPicker
            label="recipe"
            photos={{ photoUrl: url, photoUrls: urls }}
            placeholder={<span>default</span>}
            actions={actions}
        />,
    );
    await user.click(
        screen.getByRole('button', { name: 'View recipe photos (2)' }),
    );
    const viewer = document.querySelector('dialog.photo-viewer')!;
    const field = () =>
        document.querySelector<HTMLTextAreaElement>('.photo-caption-field');

    await user.click(button('Add a caption'));
    // ✕ "Add Caption" ✓ replace the count and the close button.
    expect(viewer.querySelector('.photo-caption-header')).toHaveTextContent(
        'Add Caption',
    );
    expect(button('Close')).toBeUndefined();
    expect(viewer).not.toHaveTextContent('1 of 2');
    await user.type(field()!, 'Brunch');
    await user.click(button('Cancel caption'));
    expect(field()).not.toBeNull();
    await user.click(screen.getByText('Discard Changes'));
    expect(actions.change).not.toHaveBeenCalled();
    expect(field()).toBeNull();
    expect(button('Close')).toBeDefined();

    await user.click(button('Add a caption'));
    await user.type(field()!, 'Brunch');
    await user.click(button('Save caption'));
    expect(actions.change).toHaveBeenLastCalledWith({
        photoUrl: url,
        photoUrls: urls,
        photoCaptions: { [url]: 'Brunch' },
    });
    expect(field()).toBeNull();
    expect(viewer).toHaveTextContent('1 of 2');
});
