import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// One-time reset: wipe every previously saved account / login so sign-up starts from scratch.
try {
  const RESET_FLAG = 'trippism_accounts_reset_v1';
  if (!localStorage.getItem(RESET_FLAG)) {
    ['trippism_mysql_users', 'trippism_user'].forEach((k) => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    });
    localStorage.setItem(RESET_FLAG, '1');
  }
} catch {
  // storage blocked – nothing to clear
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
