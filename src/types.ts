export type POStatus = 'borrador' | 'enviada' | 'aprobada' | 'recibida' | 'cancelada';

export type CurrencyCode = 'CRC' | 'USD' | 'MXN' | 'EUR' | 'COP' | 'ARS' | 'CLP' | 'PEN';

export type AppView = 'ordenes' | 'editor' | 'proveedores' | 'configuracion';

export interface LineItem {
  id: string;
  sku: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  discountPercent: number;
  taxPercent: number;
}

export interface Vendor {
  id: string;
  companyId: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  taxId: string;
  address: string;
  defaultPaymentTerms: string;
  notes?: string;
}

export interface CatalogItem {
  id: string;
  sku: string;
  description: string;
  unit: string;
  unitPrice: number;
  taxPercent: number;
  category: string;
}

export interface CompanyProfile {
  id: string;
  name: string;
  taxId: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  shippingAddress: string;
  logoDataUrl?: string;
  poPrefix: string;
  nextSequence: number;
  defaultCurrency: CurrencyCode;
  defaultTaxPercent: number;
  defaultPaymentTerms: string;
  defaultNotes: string;
  defaultAuthorizedBy: string;
}

export interface PurchaseOrder {
  id: string;
  companyId: string;
  poNumber: string;
  status: POStatus;
  issueDate: string;
  deliveryDate: string;
  currency: CurrencyCode;
  paymentTerms: string;
  reference: string;
  vendorId?: string;
  vendorName: string;
  vendorContact: string;
  vendorEmail: string;
  vendorPhone: string;
  vendorTaxId: string;
  vendorAddress: string;
  shipToAddress: string;
  items: LineItem[];
  globalDiscountPercent: number;
  shippingCost: number;
  notes: string;
  terms: string;
  authorizedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface POTotals {
  subtotal: number;
  lineDiscounts: number;
  globalDiscount: number;
  taxableBase: number;
  taxTotal: number;
  shipping: number;
  grandTotal: number;
}

export interface AppBackup {
  version: number;
  exportedAt: string;
  companies: CompanyProfile[];
  vendors: Vendor[];
  catalog: CatalogItem[];
  orders: PurchaseOrder[];
}
