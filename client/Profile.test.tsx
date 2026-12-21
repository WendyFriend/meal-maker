import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { mealPreferencesEnabled } from './features';
import Profile from './Profile';
import { routeFromPath } from './navigation/pages';
import { AuthContext, type AuthContextValue } from './auth/context';
import { deleteAccount } from './services/accountService';
import { mockPickerEnvironment } from './test/pickerEnvironment';
import { loadAppAdmin, setPaymentModel, setPlusAccount } from './plus/plus';

const auth = vi.hoisted(() => ({
    user: {
        id: 'user',
        email: 'sam@example.com',
    } as Record<string, unknown>,
}));
vi.mock('./auth/useAuth', () => ({ useAuth: () => auth }));
const supabase = vi.hoisted(() => ({
    auth: { updateUser: vi.fn(async () => ({ error: null })) },
}));
vi.mock('./lib/supabase', () => ({ supabase }));
const appSettings = vi.hoisted(() => ({
    getPaymentModel: vi.fn(async () => undefined),
    isAppAdmin: vi.fn(async () => true),
    savePaymentModel: vi.fn(async () => undefined),
}));
vi.mock('./services/appSettingsService', () => appSettings);
vi.mock('./services/accountService', () => ({
    deleteAccount: vi.fn().mockResolvedValue(undefined),
}));

beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
});

function renderProfile() {
    const onSignOut = vi.fn();
    const onAccountDeleted = vi.fn();
    render(
        <AuthContext.Provider value={auth as unknown as AuthContextValue}>
            <Profile
                onSignOut={onSignOut}
                onAccountDeleted={onAccountDeleted}
            />
        </AuthContext.Provider>,
    );
    return { onSignOut, onAccountDeleted };
}

it('shows the email, Log Out and Delete Account', () => {
    renderProfile();
    expect(screen.getByText('sam@example.com')).toBeVisible();
    expect(
        screen.getAllByRole('button').map((button) => button.textContent),
    ).toEqual([
        'Daily targetsAdults',
        'Nutrients shownAll',
        'Log Out',
        'Delete Account',
    ]);
});

it('logs out, and deletes the account only after confirming', async () => {
    const user = userEvent.setup();
    const { onSignOut, onAccountDeleted } = renderProfile();

    await user.click(screen.getByRole('button', { name: 'Log Out' }));
    expect(onSignOut).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: 'Delete Account' }));
    expect(deleteAccount).not.toHaveBeenCalled();
    const confirm = document.querySelector<HTMLButtonElement>(
        '.profile-delete-confirm .confirm-popover-button',
    )!;
    expect(confirm.closest('[popover]')).toHaveTextContent(
        'permanently deleted',
    );
    await user.click(confirm);
    expect(deleteAccount).toHaveBeenCalledOnce();
    await waitFor(() => expect(onAccountDeleted).toHaveBeenCalledOnce());
});

it('toggles meal preferences from the development-only setting', async () => {
    const user = userEvent.setup();
    renderProfile();
    const toggle = screen.getByRole('switch', {
        name: 'Show meal preferences',
    });
    expect(toggle).toBeChecked();
    expect(mealPreferencesEnabled()).toBe(true);

    await user.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(mealPreferencesEnabled()).toBe(false);
});

it('saves the calorie bars setting with the account', async () => {
    renderProfile();
    const toggle = screen.getByRole('switch', { name: 'Calorie bars' });
    expect(toggle).toBeChecked();
    expect(toggle).toHaveAccessibleDescription(/share of a meal’s calories/);
    await userEvent.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(supabase.auth.updateUser).toHaveBeenLastCalledWith({
        data: { recipe_calorie_bars: false },
    });
    await userEvent.click(toggle);
    expect(toggle).toBeChecked();
    expect(supabase.auth.updateUser).toHaveBeenLastCalledWith({
        data: { recipe_calorie_bars: true },
    });
});

it('puts the calorie bars switch back when saving fails', async () => {
    supabase.auth.updateUser.mockResolvedValueOnce({
        error: new Error('offline'),
    } as never);
    renderProfile();
    const toggle = screen.getByRole('switch', { name: 'Calorie bars' });
    await userEvent.click(toggle);
    expect(await screen.findByRole('alert')).toHaveTextContent(
        'Could not save that setting.',
    );
    expect(toggle).toBeChecked();
});

it('sets daily targets for one adult, applied once sex and age are chosen', async () => {
    mockPickerEnvironment();
    const user = userEvent.setup();
    renderProfile();
    await user.click(screen.getByRole('button', { name: /Daily targets/ }));
    await user.click(screen.getByRole('radio', { name: 'Female' }));
    expect(supabase.auth.updateUser).not.toHaveBeenCalled();
    await user.click(screen.getByRole('radio', { name: '31–50' }));
    expect(supabase.auth.updateUser).toHaveBeenLastCalledWith({
        data: { nutrient_targets: 'female:31-50' },
    });
    expect(
        screen.getByRole('button', { name: /Daily targets/ }),
    ).toHaveTextContent('Woman, 31–50');
});

it('changes one nutrient’s target, and puts its default back', async () => {
    mockPickerEnvironment();
    const user = userEvent.setup();
    renderProfile();
    await user.click(screen.getByRole('button', { name: /Daily targets/ }));
    const calcium = screen.getByRole('textbox', { name: 'Calcium' });
    const row = calcium.closest('.daily-targets-row');
    expect(row).toHaveTextContent('mg · RDA');
    expect(calcium).toHaveValue('1,000');
    await user.click(screen.getByRole('button', { name: 'Edit Calcium' }));
    expect(calcium).toHaveFocus();
    await user.keyboard('1200{Enter}');
    expect(supabase.auth.updateUser).toHaveBeenLastCalledWith({
        data: { nutrient_target_overrides: { calciumPer100g: 1200 } },
    });
    expect(calcium).toHaveValue('1,200');
    expect(row).toHaveTextContent('RDA 1,000 mg');
    expect(
        screen.getByRole('button', { name: /Daily targets/ }),
    ).toHaveTextContent('· Adjusted');
    await user.click(
        screen.getByRole('button', { name: 'Reset Calcium to 1,000 mg' }),
    );
    expect(supabase.auth.updateUser).toHaveBeenLastCalledWith({
        data: { nutrient_target_overrides: {} },
    });
    expect(calcium).toHaveValue('1,000');
});

it('hides a nutrient from Key nutrients and Daily targets, and shows it again', async () => {
    mockPickerEnvironment();
    const user = userEvent.setup();
    renderProfile();
    await user.click(screen.getByRole('button', { name: /Nutrients shown/ }));
    const iron = screen.getByRole('switch', { name: 'Iron' });
    expect(iron).toBeChecked();
    await user.click(iron);
    expect(supabase.auth.updateUser).toHaveBeenLastCalledWith({
        data: { hidden_nutrients: ['ironPer100g'] },
    });
    expect(iron).not.toBeChecked();
    expect(
        screen.getByRole('button', { name: /Nutrients shown/ }),
    ).toHaveTextContent('11 of 12');
    await user.click(screen.getByRole('switch', { name: 'Total sugars' }));
    expect(supabase.auth.updateUser).toHaveBeenLastCalledWith({
        data: { hidden_nutrients: ['ironPer100g', 'sugarPer100g'] },
    });

    await user.click(iron);
    await user.click(screen.getByRole('switch', { name: 'Total sugars' }));
    expect(supabase.auth.updateUser).toHaveBeenLastCalledWith({
        data: { hidden_nutrients: [] },
    });
    expect(
        screen.getByRole('button', { name: /Nutrients shown/ }),
    ).toHaveTextContent('All');
});

it('opens Daily targets as its own page on computers', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query === '(min-width: 1024px)',
        media: query,
        addEventListener() {},
        removeEventListener() {},
    }));
    const onOpenDailyTargets = vi.fn();
    render(
        <AuthContext.Provider value={auth as unknown as AuthContextValue}>
            <Profile
                onSignOut={vi.fn()}
                onAccountDeleted={vi.fn()}
                onOpenDailyTargets={onOpenDailyTargets}
            />
        </AuthContext.Provider>,
    );
    await userEvent.click(
        screen.getByRole('button', { name: /Daily targets/ }),
    );
    expect(onOpenDailyTargets).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(routeFromPath('/profile/daily-targets')).toEqual({
        page: 'daily-targets',
    });
    vi.unstubAllGlobals();
});

it('offers the tip jar on donations, and the owner the switch to Plus', async () => {
    const user = userEvent.setup();
    setPaymentModel('donations');
    setPlusAccount('user', null);
    const onOpenSupport = vi.fn();
    render(
        <AuthContext.Provider value={auth as unknown as AuthContextValue}>
            <Profile
                onSignOut={vi.fn()}
                onAccountDeleted={vi.fn()}
                onOpenFeedback={vi.fn()}
                onOpenPlus={vi.fn()}
                onOpenSupport={onOpenSupport}
            />
        </AuthContext.Provider>,
    );
    expect(screen.queryByText('Membership')).not.toBeInTheDocument();
    await user.click(
        screen.getByRole('button', { name: 'Support Meal Maker' }),
    );
    expect(onOpenSupport).toHaveBeenCalled();

    // Only the owner sees the switch.
    expect(
        screen.queryByRole('switch', { name: 'Meal Maker Plus' }),
    ).toBeNull();
    await act(() => loadAppAdmin('user'));
    const toggle = screen.getByRole('switch', { name: 'Meal Maker Plus' });
    expect(toggle).not.toBeChecked();
    await user.click(toggle);
    expect(appSettings.savePaymentModel).toHaveBeenCalledWith('plus');
    expect(screen.getByText('Membership')).toBeInTheDocument();
    expect(
        screen.queryByRole('button', { name: 'Support Meal Maker' }),
    ).not.toBeInTheDocument();

    // A refused save puts it back.
    appSettings.savePaymentModel.mockRejectedValueOnce(new Error('no'));
    await user.click(screen.getByRole('switch', { name: 'Meal Maker Plus' }));
    await waitFor(() =>
        expect(
            screen.getByRole('switch', { name: 'Meal Maker Plus' }),
        ).toBeChecked(),
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
        'Could not change how Meal Maker is paid for.',
    );
    setPaymentModel('donations');
});
