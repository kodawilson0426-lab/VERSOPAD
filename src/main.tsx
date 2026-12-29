import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { applySettings, getSharedSettingsStore } from './settings';
import './design/global.css';

// Apply persisted settings before first paint so an explicit theme
// (graphite/paper/contrast) never flashes the OS-default palette.
// App keeps them applied on change and on OS scheme/motion changes.
applySettings(getSharedSettingsStore().get());

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('VersoPad: #root element not found in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
