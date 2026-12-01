// constants.ts — All runtime config read from environment variables.
// Prod URL is hardcoded as fallback so the bundle never crashes
// if VITE_API_BASE_URL is not injected correctly at Docker build time.

const PROD_API_URL = 'https://api.fixit-bluetechnology.co.ke/api/v1';

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL || PROD_API_URL;

export const MPESA_PAYBILL: string    = import.meta.env.VITE_MPESA_PAYBILL    ?? '';
export const APP_NAME: string         = import.meta.env.VITE_APP_NAME         ?? 'Fixit Blue Technology';
export const PAYMENTS_API_URL: string = import.meta.env.VITE_PAYMENTS_API_URL ?? '';
export const PAYMENTS_API_KEY: string = import.meta.env.VITE_PAYMENTS_API_KEY ?? '';
