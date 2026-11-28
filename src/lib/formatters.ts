import type { Language } from '../types/sqa';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliDigitsOnly(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);
}

/**
 * Formats numbers cleanly for Bengali or English display.
 * IMPORTANT: Never pass UUIDs, IDs, or code snippets into this function!
 */
export function bnNumber(num: number | string, language: Language): string {
  const n = Number(num);
  if (!Number.isFinite(n)) return '0';
  const formatted = new Intl.NumberFormat(language === 'bn' ? 'bn-BD' : 'en-US', {
    maximumFractionDigits: 2,
    useGrouping: true,
  }).format(n);
  return language === 'bn' ? toBengaliDigitsOnly(formatted) : formatted;
}

export function formatMoney(amount: number, language: Language): string {
  return `৳${bnNumber(amount, language)}`;
}

export function csvCell(value: unknown): string {
  let text = String(value ?? '');
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function themeColorLuminance(hex: string): number {
  const channels = (hex.match(/[0-9a-f]{2}/gi) ?? ['00', '00', '00'])
    .map((channel) => parseInt(channel, 16) / 255)
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function themeContrastRatio(first: string, second: string): number {
  const values = [themeColorLuminance(first), themeColorLuminance(second)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

export function createLocalId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    return (char === 'x' ? random : (random & 3) | 8).toString(16);
  });
}

export function calculateOrderAmounts(price: number, quantity: number, coupon: string) {
  const safePrice = Number.isFinite(Number(price)) ? Number(price) : 0;
  const safeQty = Number.isFinite(Number(quantity)) ? Number(quantity) : 0;
  // Quantity must be a whole number of at least 1. Never compute (or display)
  // negative money for zero/negative quantities — invalid orders total ৳0.
  const valid = Number.isInteger(safeQty) && safeQty >= 1;
  if (!valid) {
    return { subtotal: 0, discount: 0, tax: 0, total: 0, valid };
  }
  const subtotal = safePrice * safeQty;
  const discount = String(coupon).trim().toUpperCase() === 'SAVE20' ? subtotal * 0.2 : 0;
  const tax = (subtotal - discount) * 0.1;
  return { subtotal, discount, tax, total: subtotal - discount + tax, valid };
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim().length > 0) return msg;
  }
  return fallback;
}
