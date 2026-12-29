import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// Without its stylesheet the page starts again, or says so (index.html).
if (!('failed' in document.documentElement.dataset)) {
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
}
