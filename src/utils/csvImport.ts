import type { Vendor } from '../types';
import { generateId } from './format';

function normalizeHeader(h: string): string {
  return h
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Detect comma vs semicolon delimiter from the header line.
 */
function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/)[0] || '';
  const commas = (firstLine.match(/,/g) || []).length;
  const semis = (firstLine.match(/;/g) || []).length;
  return semis > commas ? ';' : ',';
}

/**
 * Lightweight RFC-4180 CSV parser supporting quoted fields, escaped quotes,
 * embedded newlines, UTF-8 BOM, and comma or semicolon delimiters.
 */
export function parseCSVRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const cand of candidates) {
    const exact = headers.findIndex((h) => h === cand);
    if (exact !== -1) return exact;
  }
  for (const cand of candidates) {
    const partial = headers.findIndex((h) => h.includes(cand));
    if (partial !== -1) return partial;
  }
  return -1;
}

export interface OdooImportResult {
  vendors: Vendor[];
  skippedEmpty: number;
  detectedColumns: string[];
}

export function parseOdooVendorsCSV(rawText: string): OdooImportResult {
  const rows = parseCSVRows(rawText);
  if (rows.length < 2) {
    return { vendors: [], skippedEmpty: 0, detectedColumns: [] };
  }

  const rawHeaders = rows[0];
  const headers = rawHeaders.map(normalizeHeader);

  const nameIdx = findColumnIndex(headers, [
    'name',
    'display_name',
    'nombre a mostrar',
    'nombre completo',
    'razon social',
    'nombre',
    'proveedor',
    'empresa',
    'compania',
  ]);
  const contactIdx = findColumnIndex(headers, [
    'contact',
    'contacto',
    'atencion',
    'persona de contacto',
    'parent_name',
  ]);
  const emailIdx = findColumnIndex(headers, [
    'email',
    'correo electronico',
    'correo',
    'e-mail',
  ]);
  const phoneIdx = findColumnIndex(headers, [
    'phone',
    'telefono',
    'tel',
    'mobile',
    'movil',
    'celular',
  ]);
  const mobileIdx = findColumnIndex(headers, ['mobile', 'movil', 'celular']);
  const taxIdx = findColumnIndex(headers, [
    'vat',
    'rfc',
    'nif',
    'nit',
    'cif',
    'tax id',
    'tax_id',
    'id fiscal',
    'identificacion fiscal',
    'numero de identificacion',
  ]);
  const fullAddressIdx = findColumnIndex(headers, ['contact_address', 'direccion completa', 'address', 'direccion']);
  const streetIdx = findColumnIndex(headers, ['street', 'calle']);
  const street2Idx = findColumnIndex(headers, ['street2', 'calle 2', 'colonia']);
  const cityIdx = findColumnIndex(headers, ['city', 'ciudad', 'municipio']);
  const stateIdx = findColumnIndex(headers, ['state_id', 'state', 'estado', 'provincia']);
  const zipIdx = findColumnIndex(headers, ['zip', 'codigo postal', 'cp', 'c.p.']);
  const countryIdx = findColumnIndex(headers, ['country_id', 'country', 'pais']);
  const termsIdx = findColumnIndex(headers, [
    'property_supplier_payment_term_id',
    'payment_term',
    'terminos de pago',
    'plazo de pago',
    'condiciones de pago',
  ]);
  const notesIdx = findColumnIndex(headers, ['comment', 'notas', 'notes']);

  const detectedColumns: string[] = [];
  if (nameIdx !== -1) detectedColumns.push('Nombre');
  if (taxIdx !== -1) detectedColumns.push('ID Fiscal');
  if (emailIdx !== -1) detectedColumns.push('Correo');
  if (phoneIdx !== -1 || mobileIdx !== -1) detectedColumns.push('Teléfono');
  if (fullAddressIdx !== -1 || streetIdx !== -1 || cityIdx !== -1) detectedColumns.push('Dirección');

  const vendors: Vendor[] = [];
  let skippedEmpty = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const get = (idx: number) => (idx >= 0 && idx < r.length ? r[idx].trim() : '');

    const name = get(nameIdx);
    if (!name) {
      skippedEmpty += 1;
      continue;
    }

    const phone = get(phoneIdx) || get(mobileIdx);

    let address = get(fullAddressIdx);
    if (!address) {
      const parts = [
        get(streetIdx),
        get(street2Idx),
        get(cityIdx),
        get(stateIdx),
        get(zipIdx) ? `C.P. ${get(zipIdx)}` : '',
        get(countryIdx),
      ].filter(Boolean);
      address = parts.join(', ');
    } else {
      address = address.replace(/\s*\n\s*/g, ', ');
    }

    const notesRaw = get(notesIdx).replace(/<[^>]*>/g, '').trim();

    vendors.push({
      id: generateId(),
      name: name.slice(0, 200),
      contactName: get(contactIdx).slice(0, 160),
      email: get(emailIdx).slice(0, 200),
      phone: phone.slice(0, 64),
      taxId: get(taxIdx).slice(0, 64),
      address: address.slice(0, 400),
      defaultPaymentTerms: get(termsIdx).slice(0, 120) || 'Net 30 días',
      ...(notesRaw ? { notes: notesRaw.slice(0, 1000) } : {}),
    });
  }

  return { vendors, skippedEmpty, detectedColumns };
}
