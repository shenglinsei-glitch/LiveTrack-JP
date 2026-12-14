
import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './styles/favearchive-fixes.css';
import dayjs from 'dayjs';
import weekday from 'dayjs/plugin/weekday';
import localeData from 'dayjs/plugin/localeData';
import customParseFormat from 'dayjs/plugin/customParseFormat';

// Ant Design 5's DatePicker and TimePicker components use dayjs by default
// and require these specific plugins to be extended to function correctly.
// Without these, internal calls like date.weekday() will fail.
dayjs.extend(weekday);
dayjs.extend(localeData);
dayjs.extend(customParseFormat);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const baseUrl = import.meta.env.BASE_URL || '/';
    navigator.serviceWorker.register(`${baseUrl}sw.js`, { scope: baseUrl }).catch((error) => {
      console.error('Service Worker registration failed:', error);
    });
  });
}


const rootElement = document.getElementById('root');
if (rootElement) {
  const root = createRoot(rootElement);
  root.render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
