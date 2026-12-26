export const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || '';

export const isClerkReady = Boolean(
  clerkPublishableKey &&
    !clerkPublishableKey.includes('your-clerk-publishable-key') &&
    !clerkPublishableKey.includes('your_clerk_publishable_key')
);
