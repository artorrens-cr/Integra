import type { CompanyProfile, PurchaseOrder, Vendor } from '../types';

export const STORAGE_KEYS = {
  companies: 'integra_companies_v3',
  vendors: 'integra_vendors_v3',
  orders: 'integra_orders_v3',
};

export const DEFAULT_COMPANIES: CompanyProfile[] = [
  {
    id: 'comp-1',
    name: 'Empresa 1',
    taxId: '',
    email: '',
    phone: '',
    website: '',
    address: '',
    shippingAddress: '',
    poPrefix: 'OC',
    nextSequence: 1,
    defaultCurrency: 'CRC',
    defaultTaxPercent: 13,
    defaultPaymentTerms: 'Contado',
    defaultNotes: 'Favor de incluir el número de orden de compra en la factura.',
    defaultAuthorizedBy: '',
  },
  {
    id: 'comp-2',
    name: 'Empresa 2',
    taxId: '',
    email: '',
    phone: '',
    website: '',
    address: '',
    shippingAddress: '',
    poPrefix: 'OC',
    nextSequence: 1,
    defaultCurrency: 'CRC',
    defaultTaxPercent: 13,
    defaultPaymentTerms: 'Contado',
    defaultNotes: 'Favor de incluir el número de orden de compra en la factura.',
    defaultAuthorizedBy: '',
  },
];

export const DEFAULT_VENDORS: Vendor[] = [];
export const DEFAULT_ORDERS: PurchaseOrder[] = [];

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadCompaniesFromStorage(): CompanyProfile[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.companies);
    if (raw) {
      const parsed = JSON.parse(raw) as CompanyProfile[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to defaults
  }
  return DEFAULT_COMPANIES;
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
