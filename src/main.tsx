import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Register conservative PWA service worker for public assets & offline fallback
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch(() => {
        // Ignore service worker registration errors in restricted iframe environments
      });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
