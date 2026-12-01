// constants.ts — All runtime config read from environment variables.
// Prod values are hardcoded as fallbacks so the bundle never crashes
// if VITE_* vars are not injected correctly at Docker build time.

const PROD_API_URL          = 'https://api.fixit-bluetechnology.co.ke/api/v1';
const PROD_PAYMENTS_API_URL = 'https://pay.fixit-bluetechnology.co.ke';
const PROD_PAYMENTS_API_KEY = '9e96df5f8cf7e4f7c8da9ea7b2e394b0bdafc75336924f81be4a058b4cc7e35d';

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL || PROD_API_URL;

export const MPESA_PAYBILL: string    = import.meta.env.VITE_MPESA_PAYBILL    ?? '';
export const APP_NAME: string         = import.meta.env.VITE_APP_NAME         ?? 'Fixit Blue Technology';

export const PAYMENTS_API_URL: string =
  import.meta.env.VITE_PAYMENTS_API_URL || PROD_PAYMENTS_API_URL;

export const PAYMENTS_API_KEY: string =
  import.meta.env.VITE_PAYMENTS_API_KEY || PROD_PAYMENTS_API_KEY;

