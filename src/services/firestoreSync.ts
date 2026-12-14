import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { CatalogItem, CompanyProfile, PurchaseOrder, Vendor } from '../types';

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').slice(0, maxLen);
}

function clampNum(val: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeCompany(c: CompanyProfile): CompanyProfile {
  const base: CompanyProfile = {
    id: clampStr(c.id, 128),
    name: clampStr(c.name || 'Sin nombre', 200),
    taxId: clampStr(c.taxId, 64),
    email: clampStr(c.email, 200),
    phone: clampStr(c.phone, 64),
    website: clampStr(c.website, 200),
    address: clampStr(c.address, 400),
    shippingAddress: clampStr(c.shippingAddress, 400),
    poPrefix: clampStr((c.poPrefix || 'OC').trim(), 24),
    nextSequence: Math.round(clampNum(c.nextSequence, 1, 9999999, 1)),
    defaultCurrency: c.defaultCurrency || 'MXN',
    defaultTaxPercent: clampNum(c.defaultTaxPercent, 0, 100, 16),
    defaultPaymentTerms: clampStr(c.defaultPaymentTerms, 120),
    defaultNotes: clampStr(c.defaultNotes, 1000),
    defaultAuthorizedBy: clampStr(c.defaultAuthorizedBy, 160),
  };
  if (c.logoDataUrl && c.logoDataUrl.length <= 250000) {
    base.logoDataUrl = c.logoDataUrl;
  }
  return base;
}

export function sanitizeVendor(v: Vendor): Vendor {
  const base: Vendor = {
    id: clampStr(v.id, 128),
    companyId: clampStr(v.companyId || 'comp-1', 128),
    name: clampStr(v.name || 'Sin nombre', 200),
    contactName: clampStr(v.contactName, 160),
    email: clampStr(v.email, 200),
    phone: clampStr(v.phone, 64),
    taxId: clampStr(v.taxId, 64),
    address: clampStr(v.address, 400),
    defaultPaymentTerms: clampStr(v.defaultPaymentTerms, 120),
  };
  if (v.notes !== undefined) {
    base.notes = clampStr(v.notes, 1000);
  }
  return base;
}

export function sanitizeCatalogItem(item: CatalogItem): CatalogItem {
  return {
    id: clampStr(item.id, 128),
    sku: clampStr(item.sku, 64),
    description: clampStr(item.description || 'Artículo', 300),
    unit: clampStr(item.unit || 'pza', 32),
    unitPrice: clampNum(item.unitPrice, 0, 1000000000, 0),
    taxPercent: clampNum(item.taxPercent, 0, 100, 16),
    category: clampStr(item.category, 100),
  };
}

export function sanitizeOrder(po: PurchaseOrder): PurchaseOrder {
  const clean: PurchaseOrder = {
    id: clampStr(po.id, 128),
    companyId: clampStr(po.companyId, 128),
    poNumber: clampStr(po.poNumber || 'OC', 64),
    status: po.status || 'borrador',
    issueDate: clampStr(po.issueDate, 32),
    deliveryDate: clampStr(po.deliveryDate, 32),
    currency: po.currency || 'MXN',
    paymentTerms: clampStr(po.paymentTerms, 120),
    reference: clampStr(po.reference, 240),
    vendorName: clampStr(po.vendorName, 200),
    vendorContact: clampStr(po.vendorContact, 160),
    vendorEmail: clampStr(po.vendorEmail, 200),
    vendorPhone: clampStr(po.vendorPhone, 64),
    vendorTaxId: clampStr(po.vendorTaxId, 64),
    vendorAddress: clampStr(po.vendorAddress, 400),
    shipToAddress: clampStr(po.shipToAddress, 400),
    items: (po.items || []).slice(0, 100).map((li) => ({
      id: clampStr(li.id, 128),
      sku: clampStr(li.sku, 64),
      description: clampStr(li.description, 300),
      quantity: clampNum(li.quantity, 0, 100000000, 0),
      unit: clampStr(li.unit || 'pza', 32),
      unitPrice: clampNum(li.unitPrice, 0, 1000000000, 0),
      discountPercent: clampNum(li.discountPercent, 0, 100, 0),
      taxPercent: clampNum(li.taxPercent, 0, 100, 0),
    })),
    globalDiscountPercent: clampNum(po.globalDiscountPercent, 0, 100, 0),
    shippingCost: clampNum(po.shippingCost, 0, 1000000000, 0),
    notes: clampStr(po.notes, 1500),
    terms: clampStr(po.terms, 1500),
    authorizedBy: clampStr(po.authorizedBy, 160),
    createdAt: clampStr(po.createdAt || new Date().toISOString(), 64),
    updatedAt: clampStr(po.updatedAt || new Date().toISOString(), 64),
  };
  if (po.vendorId) {
    clean.vendorId = clampStr(po.vendorId, 128);
  }
  return clean;
}

export async function loadUserWorkspace(uid: string): Promise<{
  companies: CompanyProfile[];
  vendors: Vendor[];
  catalog: CatalogItem[];
  orders: PurchaseOrder[];
}> {
  const basePath = `users/${uid}`;
  try {
    const [companiesSnap, vendorsSnap, catalogSnap, ordersSnap] = await Promise.all([
      getDocs(query(collection(db, `${basePath}/companies`), limit(50))),
      getDocs(query(collection(db, `${basePath}/vendors`), limit(5000))),
      getDocs(query(collection(db, `${basePath}/catalog`), limit(500))),
      getDocs(query(collection(db, `${basePath}/orders`), limit(2000))),
    ]);

    return {
      companies: companiesSnap.docs.map((d) => d.data() as CompanyProfile),
      vendors: vendorsSnap.docs.map((d) => d.data() as Vendor),
      catalog: catalogSnap.docs.map((d) => d.data() as CatalogItem),
      orders: ordersSnap.docs.map((d) => d.data() as PurchaseOrder),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, basePath);
  }
}

export async function seedUserWorkspace(
  uid: string,
  companies: CompanyProfile[],
  vendors: Vendor[],
  catalog: CatalogItem[],
  orders: PurchaseOrder[]
): Promise<void> {
  const basePath = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    for (const c of companies) {
      batch.set(doc(db, `${basePath}/companies`, c.id), sanitizeCompany(c));
    }
    for (const v of vendors) {
      batch.set(doc(db, `${basePath}/vendors`, v.id), sanitizeVendor(v));
    }
    for (const item of catalog) {
      batch.set(doc(db, `${basePath}/catalog`, item.id), sanitizeCatalogItem(item));
    }
    for (const po of orders) {
      batch.set(doc(db, `${basePath}/orders`, po.id), sanitizeOrder(po));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, basePath);
  }
}

export async function createOrderAndIncrementCompany(
  uid: string,
  order: PurchaseOrder,
  companyId: string,
  nextSequenceValue?: number
): Promise<void> {
  const path = `users/${uid}/orders/${order.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, `users/${uid}/orders`, order.id), sanitizeOrder(order));
    batch.update(doc(db, `users/${uid}/companies`, companyId), {
      nextSequence:
        typeof nextSequenceValue === 'number'
          ? Math.round(clampNum(nextSequenceValue, 1, 9999999, 1))
          : increment(1),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCompanyDoc(uid: string, company: CompanyProfile): Promise<void> {
  const path = `users/${uid}/companies/${company.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/companies`, company.id), sanitizeCompany(company));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCompanyDoc(uid: string, companyId: string): Promise<void> {
  const path = `users/${uid}/companies/${companyId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/companies`, companyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveVendorDoc(uid: string, vendor: Vendor): Promise<void> {
  const path = `users/${uid}/vendors/${vendor.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/vendors`, vendor.id), sanitizeVendor(vendor));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveVendorsBatch(uid: string, vendors: Vendor[]): Promise<void> {
  const path = `users/${uid}/vendors`;
  try {
    // Firestore writeBatch limit is 500 ops; chunk in groups of 400 to stay safe
    for (let i = 0; i < vendors.length; i += 400) {
      const chunk = vendors.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const v of chunk) {
        batch.set(doc(db, path, v.id), sanitizeVendor(v));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteVendorDoc(uid: string, vendorId: string): Promise<void> {
  const path = `users/${uid}/vendors/${vendorId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/vendors`, vendorId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCatalogDoc(uid: string, item: CatalogItem): Promise<void> {
  const path = `users/${uid}/catalog/${item.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/catalog`, item.id), sanitizeCatalogItem(item));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCatalogDoc(uid: string, itemId: string): Promise<void> {
  const path = `users/${uid}/catalog/${itemId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/catalog`, itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveOrderDoc(uid: string, order: PurchaseOrder): Promise<void> {
  const path = `users/${uid}/orders/${order.id}`;
  try {
    await setDoc(doc(db, `users/${uid}/orders`, order.id), sanitizeOrder(order));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateOrderStatusDoc(
  uid: string,
  orderId: string,
  status: PurchaseOrder['status'],
  updatedAt: string
): Promise<void> {
  const path = `users/${uid}/orders/${orderId}`;
  try {
    await updateDoc(doc(db, `users/${uid}/orders`, orderId), { status, updatedAt });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderDoc(
  uid: string,
  orderId: string,
  companySequenceRelease?: { companyId: string; nextSequence: number }
): Promise<void> {
  const path = `users/${uid}/orders/${orderId}`;
  try {
    if (companySequenceRelease) {
      const batch = writeBatch(db);
      batch.delete(doc(db, `users/${uid}/orders`, orderId));
      batch.update(doc(db, `users/${uid}/companies`, companySequenceRelease.companyId), {
        nextSequence: Math.round(clampNum(companySequenceRelease.nextSequence, 1, 9999999, 1)),
      });
      await batch.commit();
    } else {
      await deleteDoc(doc(db, `users/${uid}/orders`, orderId));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
