import React from 'react';
import { ClerkProvider } from '@clerk/react';
import ReactDOM from 'react-dom/client';
import './i18n/index.js';
import './index.css';
import App from './App.jsx';
import { clerkPublishableKey, isClerkReady } from './services/clerk.js';

const root = ReactDOM.createRoot(document.getElementById('root'));

root.render(
  <React.StrictMode>
    {isClerkReady ? (
      <ClerkProvider
        publishableKey={clerkPublishableKey}
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        afterSignOutUrl="/"
      >
        <App />
      </ClerkProvider>
    ) : (
      <App />
    )}
  </React.StrictMode>
);
