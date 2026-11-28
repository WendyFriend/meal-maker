import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { Analytics } from '@vercel/analytics/react';
import './index.css';
import App from './App.tsx';
import { AuthProvider } from './auth/AuthContext';
import SharedPage from './SharedPage';
import { shareIdFromPath } from './services/shareService';

registerSW({ immediate: true });

const sharedId = shareIdFromPath(window.location.pathname);

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        {sharedId ? (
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
