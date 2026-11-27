import { afterEach, expect, it, vi } from 'vitest';
import { scrollToTabs } from './pageScroll';

afterEach(() => {
    document.body.innerHTML = '';
    document.documentElement.style.removeProperty('--keyboard-inset');
    vi.restoreAllMocks();
});

/** A page scrolled to `scrollTop`, its tab bar 700px down the page. */
function page(scrollTop: number) {
    document.body.innerHTML =
        '<div class="page-transition"><section class="page"><div role="tablist"></div><div class="detail-tab-panel"></div></section></div>';
    const scroller = document.querySelector<HTMLElement>('.page-transition')!;
    Object.defineProperty(scroller, 'clientHeight', { value: 800 });
    scroller.scrollTop = scrollTop;
    const tablist = document.querySelector<HTMLElement>('[role="tablist"]')!;
    Object.defineProperty(tablist, 'offsetHeight', { value: 44 });
    // jsdom has no layout.
    tablist.getBoundingClientRect = () =>
        ({ top: 700 - scroller.scrollTop }) as DOMRect;
    return { scroller, tablist };
}

it('brings the tab bar up under the header, without keyboard room', () => {
    // Every frame at once: the move finishes, then the hold runs out.
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.stubGlobal('requestAnimationFrame', (step: FrameRequestCallback) => {
        now += 100;
        if (now < 2000) step(now);
        return 0;
    });
    const { scroller, tablist } = page(1500);
    document.documentElement.style.setProperty('--keyboard-inset', '300px');
    scrollToTabs(tablist);
    expect(scroller.scrollTop).toBe(700);
    expect(
        document.documentElement.style.getPropertyValue('--keyboard-inset'),
    ).toBe('0px');
    // A short tab still has the room to get there.
    expect(
        document
            .querySelector<HTMLElement>('.page')!
            .style.getPropertyValue('--detail-panel-min'),
    ).toBe(`${800 - 44}px`);
    vi.unstubAllGlobals();
});

it('leaves anything outside the page scroller (a sheet) where it is', () => {
    document.body.innerHTML = '<div class="sheet"><div></div></div>';
    expect(() =>
        scrollToTabs(document.querySelector<HTMLElement>('.sheet > div')),
    ).not.toThrow();
    expect(() => scrollToTabs(null)).not.toThrow();
});
