import axios from 'axios';
import { runtimeConfig } from '../../config/runtime.js';
import { supabase } from './supabase.js';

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
  (res) => res,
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
