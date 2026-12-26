import axios from 'axios';
import { runtimeConfig } from '../config/runtime.js';

let authTokenGetter = null;

export function setAuthTokenGetter(getter) {
  authTokenGetter = typeof getter === 'function' ? getter : null;
}

export const api = axios.create({
  baseURL: runtimeConfig.apiBaseUrl,
  timeout: 20000,
});

api.interceptors.request.use(async (config) => {
  if (authTokenGetter) {
    try {
      const token = await authTokenGetter();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Proceed without Authorization header if token retrieval fails
    }
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const message =
      err.response?.data?.error?.message ||
      err.message ||
      'Unable to communicate with the server.';
    return Promise.reject(new Error(message));
  }
);
