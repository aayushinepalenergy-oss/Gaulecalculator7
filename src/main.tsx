import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initAppIntegrityLock } from './utils/appIntegrityLock';
import { initTheme } from './utils/theme';
import { ErrorBoundary } from './components/ErrorBoundary';
import { installGlobalErrorHandlers } from './utils/errorSystem';

initTheme();
initAppIntegrityLock();
installGlobalErrorHandlers();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
