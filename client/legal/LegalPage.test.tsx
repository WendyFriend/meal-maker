import { render, screen } from '@testing-library/react';
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { setPaymentModel } from '../plus/plus';
import { routeFromPath } from '../navigation/pages';
import SiteFooter from '../navigation/SiteFooter';
import LegalPage from './LegalPage';
import { legalPageFromPath } from './legalPaths';

vi.mock('../services/appSettingsService', () => ({
    getPaymentModel: vi.fn(async () => undefined),
    isAppAdmin: vi.fn(async () => false),
    savePaymentModel: vi.fn(),
}));

beforeEach(() => setPaymentModel('plus'));

it('opens the public pages by their addresses', () => {
    expect(legalPageFromPath('/privacy')).toBe('privacy');
    expect(legalPageFromPath('/terms/')).toBe('terms');
    expect(legalPageFromPath('/support')).toBe('support');
    expect(legalPageFromPath('/pricing')).toBe('pricing');
    expect(legalPageFromPath('/profile')).toBeUndefined();
    // Help & Support's Send Feedback opens the app's page.
    expect(routeFromPath('/feedback')).toEqual({ page: 'feedback' });
    // Pricing's Try 7 days free opens the Plus page.
    expect(routeFromPath('/plus')).toEqual({ page: 'plus' });
});

it('links Help & Support to Send Feedback and the other pages', () => {
    render(<LegalPage kind="support" />);
    expect(
        screen.getByRole('heading', { level: 1, name: 'Help & Support' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Send Feedback' })).toHaveAttribute(
        'href',
        '/feedback',
    );
    expect(
        screen.getByRole('link', { name: 'Privacy Policy' }),
    ).toHaveAttribute('href', '/privacy');
    expect(
        screen.getByRole('link', { name: 'Terms of Service' }),
    ).toHaveAttribute('href', '/terms');
});

it('links them from the site footer', () => {
    render(<SiteFooter onNavigate={() => undefined} />);
    expect(
        screen.getByRole('link', { name: 'Help & Support' }),
    ).toHaveAttribute('href', '/support');
    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute(
        'href',
        '/privacy',
    );
    expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute(
        'href',
        '/terms',
    );
});

it('shows the tip jar on Pricing, and words the Terms, on donations', () => {
    act(() => setPaymentModel('donations'));
    const { unmount } = render(<LegalPage kind="pricing" />);
    expect(screen.getByText(/Meal Maker is free\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tip US$20' })).toHaveAttribute(
        'href',
        expect.stringMatching(/^https:\/\/buy\.stripe\.com\//),
    );
    expect(screen.queryByText('US$2.99')).not.toBeInTheDocument();
    unmount();
    render(<LegalPage kind="terms" />);
    expect(
        screen.getByRole('heading', { name: 'Free, with optional tips' }),
    ).toBeInTheDocument();
    expect(
        screen.queryByRole('heading', { name: 'Free trial' }),
    ).not.toBeInTheDocument();
});

it('links the tip jar from the footer on donations, Plus otherwise', () => {
    act(() => setPaymentModel('donations'));
    const { unmount } = render(<SiteFooter onNavigate={() => undefined} />);
    expect(
        screen.getByRole('button', { name: 'Support Meal Maker' }),
    ).toBeInTheDocument();
    expect(
        screen.queryByRole('button', { name: 'Meal Maker Plus' }),
    ).not.toBeInTheDocument();
    unmount();
    act(() => setPaymentModel('plus'));
    render(<SiteFooter onNavigate={() => undefined} />);
    expect(
        screen.getByRole('button', { name: 'Meal Maker Plus' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pricing' })).toBeInTheDocument();
});

it('shows Free and Plus with their prices on Pricing', () => {
    render(<LegalPage kind="pricing" />);
    expect(screen.getByText('US$2.99')).toBeInTheDocument();
    expect(
        screen.getByText('Or US$24.99 a year, and save 30%.'),
    ).toBeInTheDocument();
    expect(
        screen.getByRole('link', { name: 'Try 7 days free' }),
    ).toHaveAttribute('href', '/plus');
});
