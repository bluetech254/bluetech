// constants.ts — All runtime config read from environment variables.
//
// In development: standard import.meta.env.VITE_* (Vite injects from .env / .env.local).
// In production builds: __VITE_xxx__ globals injected by vite.config.ts via Rollup define,
// which reliably bypasses the import.meta.env override behaviour in Vite 6 Docker builds.

declare const __VITE_API_BASE_URL__: string;
declare const __VITE_APP_NAME__: string;
declare const __VITE_PAYMENTS_API_URL__: string;
declare const __VITE_PAYMENTS_API_KEY__: string;
declare const __VITE_MPESA_PAYBILL__: string;

// In dev the globals are not defined — fall back to import.meta.env.
const _apiBase: string =
  (typeof __VITE_API_BASE_URL__ !== 'undefined' ? __VITE_API_BASE_URL__ : null) ??
  import.meta.env.VITE_API_BASE_URL ??
  '';

if (!_apiBase) {
  throw new Error(
    '[Fixit Blue Technology] VITE_API_BASE_URL is not set.\n' +
    'Add it to your .env file (dev) or .env.production (prod).\n' +
    'Example: VITE_API_BASE_URL=https://api.fixit-bluetechnology.co.ke/api/v1'
  );
}

export const API_BASE_URL: string = _apiBase;

export const MPESA_PAYBILL: string =
  (typeof __VITE_MPESA_PAYBILL__ !== 'undefined' ? __VITE_MPESA_PAYBILL__ : null) ??
  import.meta.env.VITE_MPESA_PAYBILL ?? '';

export const APP_NAME: string =
  (typeof __VITE_APP_NAME__ !== 'undefined' ? __VITE_APP_NAME__ : null) ??
  import.meta.env.VITE_APP_NAME ?? 'Fixit Blue Technology';

export const PAYMENTS_API_URL: string =
  (typeof __VITE_PAYMENTS_API_URL__ !== 'undefined' ? __VITE_PAYMENTS_API_URL__ : null) ??
  import.meta.env.VITE_PAYMENTS_API_URL ?? '';

export const PAYMENTS_API_KEY: string =
  (typeof __VITE_PAYMENTS_API_KEY__ !== 'undefined' ? __VITE_PAYMENTS_API_KEY__ : null) ??
  import.meta.env.VITE_PAYMENTS_API_KEY ?? '';
