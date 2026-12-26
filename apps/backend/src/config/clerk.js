import { createClerkClient, verifyToken } from '@clerk/backend';
import { env } from './env.js';

let clerkClientInstance = null;

export function isClerkConfigured() {
  return Boolean(
    env.clerkSecretKey &&
      !env.clerkSecretKey.includes('your_clerk_secret_key') &&
      !env.clerkSecretKey.includes('your-clerk-secret-key')
  );
}

export function getClerkClient() {
  if (!isClerkConfigured()) {
    throw new Error(
      'Clerk is not configured. Set CLERK_SECRET_KEY in apps/backend/.env.'
    );
  }
  if (!clerkClientInstance) {
    clerkClientInstance = createClerkClient({
      secretKey: env.clerkSecretKey,
      publishableKey: env.clerkPublishableKey || undefined,
      jwtKey: env.clerkJwtKey || undefined,
    });
  }
  return clerkClientInstance;
}

export async function verifyClerkSessionToken(token) {
  if (!isClerkConfigured()) {
    throw new Error('Clerk is not configured.');
  }
  return verifyToken(token, {
    secretKey: env.clerkSecretKey,
    jwtKey: env.clerkJwtKey || undefined,
  });
}
