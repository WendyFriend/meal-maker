import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import ThemePage from './ThemePage';
import { AuthContext, type AuthContextValue } from './auth/context';

const auth = vi.hoisted(() => ({
    user: { id: 'user', email: 'sam@example.com', user_metadata: {} },
}));
vi.mock('./auth/useAuth', () => ({ useAuth: () => auth }));
const supabase = vi.hoisted(() => ({
    auth: { updateUser: vi.fn(async () => ({ error: null })) },
}));
vi.mock('./lib/supabase', () => ({ supabase }));

beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    delete document.documentElement.dataset.theme;
});

function renderPage() {
    render(
        <AuthContext.Provider value={auth as unknown as AuthContextValue}>
            <ThemePage />
        </AuthContext.Provider>,
    );
}

it('ticks the theme in use and switches at once, saving it with the account', () => {
    renderPage();
    expect(screen.getByRole('radio', { name: 'Tomato' })).toHaveAttribute(
        'aria-checked',
        'true',
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Ember' }));
    expect(document.documentElement.dataset.theme).toBe('ember');
    expect(localStorage.getItem('meal-maker-theme-v2')).toBe('ember');
    expect(screen.getByRole('radio', { name: 'Ember' })).toHaveAttribute(
        'aria-checked',
        'true',
    );
    expect(supabase.auth.updateUser).toHaveBeenCalledWith({
        data: { theme: 'ember' },
    });
});

it('groups the themes as two lists', () => {
    renderPage();
    expect(
        screen.getByRole('radiogroup', { name: 'Warm & light' }),
    ).toBeInTheDocument();
    expect(
        screen.getByRole('radiogroup', { name: 'Bold & earthy' }),
    ).toBeInTheDocument();
});
