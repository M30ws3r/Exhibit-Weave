import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-400-italic.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '../src/design/tokens.css';
import '../src/design/app.css';
import './landing.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Landing } from './Landing';

createRoot(document.getElementById('root')!).render(<React.StrictMode><Landing /></React.StrictMode>);
