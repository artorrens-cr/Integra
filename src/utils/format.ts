import type { CurrencyCode, LineItem, POStatus, POTotals, PurchaseOrder } from '../types';

export const STATUS_LABELS: Record<POStatus, string> = {
  borrador: 'Borrador',
  enviada: 'Enviada',
  aprobada: 'Aprobada',
  recibida: 'Recibida',
  cancelada: 'Cancelada',
};

export const STATUS_COLORS: Record<POStatus, string> = {
  borrador: 'text-slate-600',
  enviada: 'text-blue-700',
  aprobada: 'text-emerald-700',
  recibida: 'text-teal-700',
  cancelada: 'text-rose-700',
};

export const CURRENCY_OPTIONS: { code: CurrencyCode; label: string; symbol: string }[] = [
  { code: 'CRC', label: 'CRC — Colón costarricense', symbol: '₡' },
  { code: 'USD', label: 'USD — Dólar estadounidense', symbol: '$' },
  { code: 'MXN', label: 'MXN — Peso mexicano', symbol: '$' },
  { code: 'EUR', label: 'EUR — Euro', symbol: '€' },
  { code: 'COP', label: 'COP — Peso colombiano', symbol: '$' },
  { code: 'ARS', label: 'ARS — Peso argentino', symbol: '$' },
  { code: 'CLP', label: 'CLP — Peso chileno', symbol: '$' },
  { code: 'PEN', label: 'PEN — Sol peruano', symbol: 'S/' },
];

export const UNIT_OPTIONS = ['pza', 'caja', 'paq', 'hrs', 'serv', 'kg', 'lt', 'mts', 'lote', 'lic'];

export const PAYMENT_TERMS_OPTIONS = [
  'Contado',
  'Net 15 días',
  'Net 30 días',
  'Net 45 días',
  'Net 60 días',
  '50% anticipo / 50% entrega',
];

export function formatCurrency(amount: number, currency: CurrencyCode = 'CRC'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  try {
    const locale = currency === 'CRC' ? 'es-CR' : currency === 'USD' ? 'en-US' : 'es-MX';
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeAmount);
  } catch {
    const symbol = currency === 'CRC' ? '₡' : '$';
    return `${symbol}${safeAmount.toFixed(2)}`;
  }
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function calculateLineSubtotal(item: LineItem): number {
  const gross = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
  const discount = gross * ((Number(item.discountPercent) || 0) / 100);
  return Math.max(0, gross - discount);
}

export function calculateLineTotal(item: LineItem): number {
  const net = calculateLineSubtotal(item);
  const tax = net * ((Number(item.taxPercent) || 0) / 100);
  return net + tax;
}

export function calculatePOTotals(po: Pick<PurchaseOrder, 'items' | 'globalDiscountPercent' | 'shippingCost'>): POTotals {
  let subtotal = 0;
  let lineDiscounts = 0;
  let netAfterLineDiscounts = 0;

  for (const item of po.items) {
    const gross = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
    const lDisc = gross * ((Number(item.discountPercent) || 0) / 100);
    subtotal += gross;
    lineDiscounts += lDisc;
    netAfterLineDiscounts += Math.max(0, gross - lDisc);
  }

  const globalDiscRatio = Math.min(100, Math.max(0, Number(po.globalDiscountPercent) || 0)) / 100;
  const globalDiscount = netAfterLineDiscounts * globalDiscRatio;
  const taxableBase = Math.max(0, netAfterLineDiscounts - globalDiscount);

  let taxTotal = 0;
  for (const item of po.items) {
    const itemNet = calculateLineSubtotal(item);
    const itemAfterGlobal = itemNet * (1 - globalDiscRatio);
    taxTotal += itemAfterGlobal * ((Number(item.taxPercent) || 0) / 100);
  }

  const shipping = Math.max(0, Number(po.shippingCost) || 0);
  const grandTotal = taxableBase + taxTotal + shipping;

  return {
    subtotal,
    lineDiscounts,
    globalDiscount,
    taxableBase,
    taxTotal,
    shipping,
    grandTotal,
  };
}

export function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function formatPONumber(prefix: string, sequence: number): string {
  const cleanPrefix = (prefix || 'OC').trim().replace(/-+$/, '');
  const seq = Math.max(1, Math.floor(Number(sequence) || 1));
  return `${cleanPrefix}-${String(seq).padStart(5, '0')}`;
}

export function parsePONumberSequence(poNumber: string, prefix?: string): number | null {
  const raw = (poNumber || '').trim();
  const match = raw.match(/^(.*)-(\d+)$/);
  if (!match) return null;
  if (prefix !== undefined) {
    const cleanExpected = (prefix || 'OC').trim().replace(/-+$/, '').toLowerCase();
    const cleanActual = match[1].trim().replace(/-+$/, '').toLowerCase();
    if (cleanActual !== cleanExpected) return null;
  }
  const num = parseInt(match[2], 10);
  return Number.isFinite(num) && num >= 1 ? num : null;
}

export function getNextAvailableSequence(
  prefix: string,
  preferredStart: number,
  existingOrders: Array<{ poNumber: string }>
): number {
  const used = new Set<number>();
  for (const order of existingOrders) {
    const seq = parsePONumberSequence(order.poNumber, prefix);
    if (seq !== null) used.add(seq);
  }
  let candidate = Math.max(1, Math.floor(Number(preferredStart) || 1));
  while (used.has(candidate)) {
    candidate += 1;
  }
  return candidate;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const parts = baseISO.split('-');
  const date = parts.length === 3
    ? new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
    : new Date();
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPODownloadFilename(poNumber?: string): string {
  const cleanNumber = (poNumber || '')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-');
  return cleanNumber ? `Compra ${cleanNumber}` : 'Compra';
}

export function printPOWithTitle(poNumber?: string): void {
  const previousTitle = document.title;
  document.title = getPODownloadFilename(poNumber);

  const restoreTitle = () => {
    document.title = previousTitle;
  };
  window.addEventListener('afterprint', restoreTitle, { once: true });

  window.print();

  window.setTimeout(() => {
    window.removeEventListener('afterprint', restoreTitle);
    restoreTitle();
  }, 5000);
}

export function exportPOItemsCSV(po: PurchaseOrder): void {
  const headers = ['SKU', 'Descripcion', 'Cantidad', 'Unidad', 'Precio Unitario', 'Descuento %', 'Impuesto %', 'Subtotal'];
  const rows = po.items.map((item) => [
    `"${(item.sku || '').replace(/"/g, '""')}"`,
    `"${(item.description || '').replace(/"/g, '""')}"`,
    item.quantity,
    `"${(item.unit || '').replace(/"/g, '""')}"`,
    item.unitPrice.toFixed(2),
    item.discountPercent.toFixed(2),
    item.taxPercent.toFixed(2),
    calculateLineSubtotal(item).toFixed(2),
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  downloadFile(csv, `${getPODownloadFilename(po.poNumber)}.csv`, 'text/csv;charset=utf-8;');
}

export function exportAllOrdersCSV(orders: PurchaseOrder[]): void {
  const headers = ['Folio', 'Estado', 'Proveedor', 'Fecha Emision', 'Entrega Esperada', 'Moneda', 'Subtotal', 'Impuestos', 'Envio', 'Total'];
  const rows = orders.map((po) => {
    const t = calculatePOTotals(po);
    return [
      `"${po.poNumber}"`,
      `"${STATUS_LABELS[po.status]}"`,
      `"${(po.vendorName || '').replace(/"/g, '""')}"`,
      po.issueDate,
      po.deliveryDate,
      po.currency,
      t.taxableBase.toFixed(2),
      t.taxTotal.toFixed(2),
      t.shipping.toFixed(2),
      t.grandTotal.toFixed(2),
    ];
  });
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  downloadFile(csv, `ordenes-de-compra-${todayISO()}.csv`, 'text/csv;charset=utf-8;');
}

export function buildPOSummaryText(po: PurchaseOrder): string {
  const totals = calculatePOTotals(po);
  const lines = [
    `ORDEN DE COMPRA: ${po.poNumber}`,
    `Estado: ${STATUS_LABELS[po.status]}`,
    `Proveedor: ${po.vendorName || 'Sin especificar'}`,
    `Fecha de emisión: ${formatDate(po.issueDate)}`,
    `Entrega esperada: ${formatDate(po.deliveryDate)}`,
    `Términos de pago: ${po.paymentTerms}`,
    '',
    'Partidas:',
    ...po.items.map(
      (item, idx) =>
        `${idx + 1}. ${item.description || 'Sin descripción'} (${item.quantity} ${item.unit}) — ${formatCurrency(calculateLineSubtotal(item), po.currency)}`
    ),
    '',
    `Subtotal: ${formatCurrency(totals.taxableBase, po.currency)}`,
    `Impuestos: ${formatCurrency(totals.taxTotal, po.currency)}`,
    ...(totals.shipping > 0 ? [`Envío: ${formatCurrency(totals.shipping, po.currency)}`] : []),
    `TOTAL: ${formatCurrency(totals.grandTotal, po.currency)}`,
  ];
  return lines.join('\n');
}

export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
