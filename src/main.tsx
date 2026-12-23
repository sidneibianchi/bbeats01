import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.error('Failed to register offline app support:', error);
    });
  });
}

if ('storage' in navigator && typeof navigator.storage.persist === 'function') {
  navigator.storage.persist().then((granted) => {
    if (!granted) {
      console.warn('Persistent browser storage was not granted; offline data may be cleared by the browser.');
    }
  }).catch((error: unknown) => {
    console.warn('Could not request persistent browser storage:', error);
  });
}

createRoot(document.getElementById('root')!).render(<App />);
