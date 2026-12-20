import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { Analytics } from '@vercel/analytics/react';
import './index.css';
import App from './App.tsx';
import { AuthProvider } from './auth/AuthContext';
import { legalPageFromPath } from './legal/legalPaths';
import SharedPage from './SharedPage';
import { shareIdFromPath } from './services/shareService';
import { applyTheme, storedTheme } from './themes';

// Public pages (pricing, support, privacy, terms) load only when opened.
// eslint-disable-next-line react-refresh/only-export-components -- the entry file is never hot-reloaded on its own.
const LegalPage = lazy(() => import('./legal/LegalPage'));

// The theme chosen last on this device, before anything paints.
applyTheme(storedTheme());

// No picture drags like a file: a click on a card's picture that moves the
// mouse a few pixels would start dragging the image and never click. The
// app's own drags (foods, meals, photos) use pointer events.
document.addEventListener('dragstart', (event) => {
    if (event.target instanceof HTMLImageElement) event.preventDefault();
});

registerSW({ immediate: true });

const sharedId = shareIdFromPath(window.location.pathname);
const legalPage = legalPageFromPath(window.location.pathname);

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        {legalPage ? (
            // Support, Privacy and Terms: public, no account needed.
            <Suspense fallback={null}>
                <LegalPage kind={legalPage} />
            </Suspense>
        ) : sharedId ? (
            // A shared recipe or day: for anyone; keeping it asks for an
            // account.
            <AuthProvider>
                <SharedPage id={sharedId} />
            </AuthProvider>
        ) : (
            <AuthProvider>
                <App />
            </AuthProvider>
        )}
        <Analytics />
    </StrictMode>,
);
