import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

declare global {
  interface Window {
    /**
     * Settles when the stylesheet is there. Without it the page restarts, or says so (index.html).
     * Missing where a content blocker stops inline scripts.
     */
    styled?: Promise<void>;
  }
}

void Promise.resolve(window.styled).then(() => {
  // Everything came: the next failure may restart the page again.
  try {
    sessionStorage.removeItem('restarted');
  } catch {
    // Blocked storage: then there was no automatic restart either.
  }
  // The HTML title is for the initial response. React supplies one per route.
  document.head.querySelector('title')?.remove();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});
