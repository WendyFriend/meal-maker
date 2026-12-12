import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
    cleanup();
    // Each test opens the app at its home address, as a fresh page would
    // (Create Recipe and recipes have addresses of their own). Server tests
    // run in Node, with no window.
    if (typeof window !== 'undefined')
        window.history.replaceState(null, '', '/');
});
