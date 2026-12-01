// constants.ts — All runtime config read from environment variables.
//
// In development: standard import.meta.env.VITE_* (Vite injects from .env / .env.local).
// In production builds: __VITE_xxx__ globals injected by vite.config.ts via Rollup define,
// which reliably bypasses the import.meta.env override behaviour in Vite 6 Docker builds.

// Prod URL is the hardcoded fallback so the bundle never crashes even if the
// build environment doesn't inject VITE_API_BASE_URL correctly.
const PROD_API_URL = 'https://api.fixit-bluetechnology.co.ke/api/v1';

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL || PROD_API_URL;

export const MPESA_PAYBILL: string  = import.meta.env.VITE_MPESA_PAYBILL   ?? '';
export const APP_NAME: string       = import.meta.env.VITE_APP_NAME        ?? 'Fixit Blue Technology';
export const PAYMENTS_API_URL: string = import.meta.env.VITE_PAYMENTS_API_URL ?? '';
export const PAYMENTS_API_KEY: string = import.meta.env.VITE_PAYMENTS_API_KEY ?? '';
