import '@fontsource-variable/readex-pro';
import { isTauri } from '@tauri-apps/api/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { previewTools } from './preview';
import { createSampleScanner } from './sample';
import { tauriScanner } from './tauri';

// In a plain browser there is no engine, so show sample data.
const desktop = isTauri();
const scanner = desktop ? tauriScanner : createSampleScanner();

createRoot(document.getElementById('root')!).render(<StrictMode><App scanner={scanner} tools={desktop ? null : previewTools} /></StrictMode>);
