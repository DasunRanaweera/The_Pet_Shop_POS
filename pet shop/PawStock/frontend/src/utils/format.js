const TIMEZONE = import.meta.env.VITE_TIMEZONE || 'Asia/Colombo';
const CURRENCY = import.meta.env.VITE_CURRENCY || 'LKR';

export function formatLKR(amount) {
  const num = Number(amount || 0);
  return `${CURRENCY} ${num.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-LK', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

export function formatDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-LK', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(new Date(value));
}

export const ROLE_LABELS = {
  super_admin: 'Super Admin / Owner',
  admin: 'Administrator',
  cashier: 'Cashier',
  stock_manager: 'Stock Manager',
  purchase_manager: 'Purchase Manager',
  accountant: 'Accountant',
  delivery_officer: 'Delivery Officer',
};
