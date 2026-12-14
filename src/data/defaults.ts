import type { CatalogItem, CompanyProfile, PurchaseOrder, Vendor } from '../types';
import { addDaysISO, todayISO } from '../utils/format';

export const STORAGE_KEYS = {
  companies: 'folio_po_companies_v2',
  legacyCompany: 'folio_po_company_v1',
  vendors: 'folio_po_vendors_v1',
  catalog: 'folio_po_catalog_v1',
  orders: 'folio_po_orders_v1',
};

export const DEFAULT_COMPANIES: CompanyProfile[] = [
  {
    id: 'comp-1',
    name: 'Norteño Estudio S.A. de C.V.',
    taxId: 'NES1804129K2',
    email: 'compras@nortenoestudio.mx',
    phone: '+52 81 8340 1920',
    website: 'www.nortenoestudio.mx',
    address: 'Av. Constitución 1840, Col. Centro, Monterrey, N.L. 64000',
    shippingAddress: 'Almacén Central — Calle Hidalgo 412, Bodega B, Monterrey, N.L. 64000',
    poPrefix: 'OC',
    nextSequence: 3,
    defaultCurrency: 'CRC',
    defaultTaxPercent: 13,
    defaultPaymentTerms: 'Net 30 días',
    defaultNotes: 'Favor de incluir el número de orden de compra en la factura y en la remisión de entrega.',
    defaultAuthorizedBy: 'Dirección de Compras',
  },
  {
    id: 'comp-2',
    name: 'Comercializadora del Norte S.A. de C.V.',
    taxId: 'CDN2109054P7',
    email: 'pagos@comercializadoranorte.mx',
    phone: '+52 81 8290 4410',
    website: 'www.comercializadoranorte.mx',
    address: 'Blvd. Díaz Ordaz 320, Col. Santa María, Monterrey, N.L. 64650',
    shippingAddress: 'CEDIS Poniente — Av. Industria 88, Nave 4, Santa Catarina, N.L. 66350',
    poPrefix: 'OC',
    nextSequence: 2,
    defaultCurrency: 'USD',
    defaultTaxPercent: 13,
    defaultPaymentTerms: '50% anticipo / 50% entrega',
    defaultNotes: 'Adjuntar acuse de recibo firmado junto con la factura correspondiente.',
    defaultAuthorizedBy: 'Gerencia Administrativa',
  },
];

export const DEFAULT_VENDORS: Vendor[] = [
  {
    id: 'ven-1',
    name: 'Tecnología y Redes del Pacífico',
    contactName: 'Mariana Salazar',
    email: 'ventas@trpacifico.com',
    phone: '+52 33 3612 8841',
    taxId: 'TRP1408225A1',
    address: 'Av. Vallarta 2450, Guadalajara, Jal. 44130',
    defaultPaymentTerms: 'Net 30 días',
    notes: 'Entrega en 3 a 5 días hábiles.',
  },
  {
    id: 'ven-2',
    name: 'Papelería Industrial Regia',
    contactName: 'Carlos Mendoza',
    email: 'pedidos@regiapapel.mx',
    phone: '+52 81 8120 3305',
    taxId: 'PIR0911037M4',
    address: 'Calzada Madero 890, Monterrey, N.L. 64590',
    defaultPaymentTerms: 'Net 15 días',
  },
  {
    id: 'ven-3',
    name: 'Mobiliario Modular del Norte',
    contactName: 'Sofía Villarreal',
    email: 'proyectos@modularnorte.mx',
    phone: '+52 55 5290 4418',
    taxId: 'MMN2002148H9',
    address: 'Blvd. Manuel Ávila Camacho 118, CDMX 11000',
    defaultPaymentTerms: '50% anticipo / 50% entrega',
  },
];

export const DEFAULT_CATALOG: CatalogItem[] = [
  {
    id: 'cat-1',
    sku: 'HW-MON-27',
    description: 'Monitor IPS 27" 4K USB-C (65W Power Delivery)',
    unit: 'pza',
    unitPrice: 8450,
    taxPercent: 16,
    category: 'Tecnología',
  },
  {
    id: 'cat-2',
    sku: 'HW-DOC-TB4',
    description: 'Docking Station Thunderbolt 4 (12 puertos)',
    unit: 'pza',
    unitPrice: 4890,
    taxPercent: 16,
    category: 'Tecnología',
  },
  {
    id: 'cat-3',
    sku: 'OF-PAP-CJA',
    description: 'Caja de papel bond tamaño carta (5,000 hojas, 75g)',
    unit: 'caja',
    unitPrice: 685,
    taxPercent: 16,
    category: 'Oficina',
  },
  {
    id: 'cat-4',
    sku: 'MOB-SIL-ERG',
    description: 'Silla ergonómica de malla con soporte lumbar ajustable',
    unit: 'pza',
    unitPrice: 5200,
    taxPercent: 16,
    category: 'Mobiliario',
  },
  {
    id: 'cat-5',
    sku: 'SRV-INS-RED',
    description: 'Servicio de configuración de red y cableado estructurado',
    unit: 'hrs',
    unitPrice: 950,
    taxPercent: 16,
    category: 'Servicios',
  },
];

const today = todayISO();

export const DEFAULT_ORDERS: PurchaseOrder[] = [
  {
    id: 'po-1',
    companyId: 'comp-1',
    poNumber: 'OC-00001',
    status: 'aprobada',
    issueDate: addDaysISO(today, -10),
    deliveryDate: addDaysISO(today, 4),
    currency: 'MXN',
    paymentTerms: 'Net 30 días',
    reference: 'REQ-204 · Equipamiento sala diseño',
    vendorId: 'ven-1',
    vendorName: 'Tecnología y Redes del Pacífico',
    vendorContact: 'Mariana Salazar',
    vendorEmail: 'ventas@trpacifico.com',
    vendorPhone: '+52 33 3612 8841',
    vendorTaxId: 'TRP1408225A1',
    vendorAddress: 'Av. Vallarta 2450, Guadalajara, Jal. 44130',
    shipToAddress: DEFAULT_COMPANIES[0].shippingAddress,
    items: [
      {
        id: 'li-1',
        sku: 'HW-MON-27',
        description: 'Monitor IPS 27" 4K USB-C (65W Power Delivery)',
        quantity: 4,
        unit: 'pza',
        unitPrice: 8450,
        discountPercent: 5,
        taxPercent: 16,
      },
      {
        id: 'li-2',
        sku: 'HW-DOC-TB4',
        description: 'Docking Station Thunderbolt 4 (12 puertos)',
        quantity: 4,
        unit: 'pza',
        unitPrice: 4890,
        discountPercent: 0,
        taxPercent: 16,
      },
    ],
    globalDiscountPercent: 0,
    shippingCost: 650,
    notes: 'Favor de incluir garantía extendida de 3 años y número de orden en la factura.',
    terms: 'El pago se realizará mediante transferencia bancaria dentro de los 30 días posteriores a la recepción de la factura validada.',
    authorizedBy: 'Dirección de Compras',
    createdAt: new Date(Date.now() - 864000000).toISOString(),
    updatedAt: new Date(Date.now() - 432000000).toISOString(),
  },
  {
    id: 'po-2',
    companyId: 'comp-2',
    poNumber: 'OC-00001',
    status: 'enviada',
    issueDate: addDaysISO(today, -3),
    deliveryDate: addDaysISO(today, 7),
    currency: 'MXN',
    paymentTerms: '50% anticipo / 50% entrega',
    reference: 'REQ-209 · Remodelación área operativa',
    vendorId: 'ven-3',
    vendorName: 'Mobiliario Modular del Norte',
    vendorContact: 'Sofía Villarreal',
    vendorEmail: 'proyectos@modularnorte.mx',
    vendorPhone: '+52 55 5290 4418',
    vendorTaxId: 'MMN2002148H9',
    vendorAddress: 'Blvd. Manuel Ávila Camacho 118, CDMX 11000',
    shipToAddress: DEFAULT_COMPANIES[1].shippingAddress,
    items: [
      {
        id: 'li-3',
        sku: 'MOB-SIL-ERG',
        description: 'Silla ergonómica de malla con soporte lumbar ajustable',
        quantity: 6,
        unit: 'pza',
        unitPrice: 5200,
        discountPercent: 0,
        taxPercent: 16,
      },
    ],
    globalDiscountPercent: 0,
    shippingCost: 1200,
    notes: 'Entregar armadas en horario de 9:00 a 16:00 hrs.',
    terms: 'Anticipo del 50% contra confirmación de pedido y 50% contra entrega a satisfacción.',
    authorizedBy: 'Gerencia Administrativa',
    createdAt: new Date(Date.now() - 259200000).toISOString(),
    updatedAt: new Date(Date.now() - 172800000).toISOString(),
  },
  {
    id: 'po-3',
    companyId: 'comp-1',
    poNumber: 'OC-00002',
    status: 'borrador',
    issueDate: today,
    deliveryDate: addDaysISO(today, 5),
    currency: 'MXN',
    paymentTerms: 'Net 15 días',
    reference: 'Reposición trimestral papelería',
    vendorId: 'ven-2',
    vendorName: 'Papelería Industrial Regia',
    vendorContact: 'Carlos Mendoza',
    vendorEmail: 'pedidos@regiapapel.mx',
    vendorPhone: '+52 81 8120 3305',
    vendorTaxId: 'PIR0911037M4',
    vendorAddress: 'Calzada Madero 890, Monterrey, N.L. 64590',
    shipToAddress: DEFAULT_COMPANIES[0].shippingAddress,
    items: [
      {
        id: 'li-4',
        sku: 'OF-PAP-CJA',
        description: 'Caja de papel bond tamaño carta (5,000 hojas, 75g)',
        quantity: 12,
        unit: 'caja',
        unitPrice: 685,
        discountPercent: 0,
        taxPercent: 16,
      },
    ],
    globalDiscountPercent: 0,
    shippingCost: 0,
    notes: DEFAULT_COMPANIES[0].defaultNotes,
    terms: 'Precios sujetos a la cotización vigente al momento de la emisión.',
    authorizedBy: 'Dirección de Compras',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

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
    const rawV2 = window.localStorage.getItem(STORAGE_KEYS.companies);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as CompanyProfile[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
    // Migrate legacy single-company storage seamlessly
    const rawLegacy = window.localStorage.getItem(STORAGE_KEYS.legacyCompany);
    if (rawLegacy) {
      const legacy = JSON.parse(rawLegacy) as Omit<CompanyProfile, 'id'>;
      return [
        { ...legacy, id: 'comp-1' },
        DEFAULT_COMPANIES[1],
      ];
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
