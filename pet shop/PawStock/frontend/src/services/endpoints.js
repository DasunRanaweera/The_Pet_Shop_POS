export const ENDPOINTS = {
  HEALTH: '/health',
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    REFRESH: '/auth/refresh',
    ME: '/auth/me',
    FORGOT_PASSWORD: '/auth/forgot-password',
    RESET_PASSWORD: '/auth/reset-password',
    CHANGE_PASSWORD: '/auth/change-password',
  },
  USERS: {
    BASE: '/users',
    SETTINGS: '/users/settings',
    AUDIT_LOGS: '/users/audit-logs',
  },
  CATEGORIES: '/categories',
  BRANDS: '/brands',
  PRODUCTS: {
    BASE: '/products',
    VARIANTS: '/products/variants',
    BY_BARCODE: (code) => `/products/barcode/${encodeURIComponent(code)}`,
  },
  BARCODES: {
    LOOKUP: (code) => `/barcodes/lookup/${encodeURIComponent(code)}`,
    GENERATE: '/barcodes/generate',
    GENERATE_SKU: '/barcodes/generate-sku',
    LABELS: '/barcodes/labels',
  },
  REPORTS: {
    DASHBOARD: '/reports/dashboard',
  },
};
