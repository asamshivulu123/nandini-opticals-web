import { runtimeConfig } from '../config/runtime.js';

export const clerkPublishableKey = runtimeConfig.clerkPublishableKey;

export const isClerkReady = Boolean(
  clerkPublishableKey &&
    !clerkPublishableKey.includes('your-clerk-publishable-key') &&
    !clerkPublishableKey.includes('your_clerk_publishable_key')
);
