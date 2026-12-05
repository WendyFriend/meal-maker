import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
    cleanup();
    // Each test opens the app at its home address, as a fresh page would
    // (Create Recipe and recipes have addresses of their own).
    window.history.replaceState(null, '', '/');
});
