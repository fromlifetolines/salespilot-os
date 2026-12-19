import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ViewModeProvider } from './contexts/ViewModeContext';
import './index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root container #root not found in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <ViewModeProvider>
      <App />
    </ViewModeProvider>
  </StrictMode>,
);
