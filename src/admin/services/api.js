import axios from 'axios';
import { runtimeConfig } from '../../config/runtime.js';
import { supabase } from './supabase.js';

const mutationListeners = new Set();

export function subscribeAdminMutations(listener) {
  mutationListeners.add(listener);
  return () => mutationListeners.delete(listener);
}

function emitAdminMutation(payload) {
  mutationListeners.forEach((fn) => {
    try {
      fn(payload);
    } catch {
      // ignore listener errors
    }
  });
}

function resolveActionLabel(method, url = '', serverMessage = '') {
  if (serverMessage) return serverMessage;
  const m = String(method || '').toUpperCase();
  if (url.includes('/upload-url')) return '';
  if (m === 'DELETE') return 'Deleted permanently from database';
  if (m === 'POST') return 'Saved & updated successfully';
  if (m === 'PATCH' || m === 'PUT') return 'Changes updated successfully';
  return '';
}

export const adminApi = axios.create({
  baseURL: runtimeConfig.apiBaseUrl,
  timeout: 25000,
});

adminApi.interceptors.request.use(async (config) => {
  if (supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      config.headers.Authorization = `Bearer ${session.access_token}`;
    }
  }
  return config;
});

adminApi.interceptors.response.use(
  (res) => {
    const method = String(res.config?.method || 'GET').toUpperCase();
    const url = String(res.config?.url || '');
    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
      const msg = resolveActionLabel(method, url, res.data?.message);
      if (msg) {
        emitAdminMutation({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          method,
          message: msg,
        });
      }
    }
    return res;
  },
  (err) => {
    const apiMessage = err.response?.data?.error?.message;
    const message =
      apiMessage ||
      (err.response?.status === 500
        ? 'Backend server error (500). Ensure the API server is running and check server logs.'
        : err.message) ||
      'Admin API request failed';
    return Promise.reject(new Error(message));
  }
);
