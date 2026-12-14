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

function cleanPhone(raw: string): string {
  // Odoo prepends a single quote before "+506..." so Excel doesn't parse it as a formula
  return raw.trim().replace(/^'+/, '').trim();
}

function cleanProvince(raw: string): string {
  return raw.trim().replace(/\s*\(CR\)\s*$/i, '').trim();
}

export interface OdooImportResult {
  vendors: Vendor[];
  skippedEmpty: number;
  detectedColumns: string[];
}

export function parseOdooVendorsCSV(rawText: string, companyId: string): OdooImportResult {
  const rows = parseCSVRows(rawText);
  if (rows.length < 2) {
    return { vendors: [], skippedEmpty: 0, detectedColumns: [] };
  }

  const rawHeaders = rows[0];
  const headers = rawHeaders.map(normalizeHeader);

  const nameIdx = findColumnIndex(headers, [
    'nombre',
    'name',
    'nombre mostrado',
    'display_name',
    'nombre completo',
    'razon social',
    'proveedor',
  ]);
  const commercialNameIdx = findColumnIndex(headers, [
    'nombre comercial',
    'commercial name',
  ]);
  const contactIdx = findColumnIndex(headers, [
    'contacto',
    'contact',
    'atencion',
    'persona de contacto',
    'comercial',
  ]);
  const emailIdx = findColumnIndex(headers, [
    'correo electronico',
    'email',
    'correo',
    'e-mail',
  ]);
  const emailFEIdx = findColumnIndex(headers, [
    'correo_fe',
    'correos de facturacion',
  ]);
  const phoneIdx = findColumnIndex(headers, [
    'telefono',
    'phone',
    'telefono/movil',
    'mobile',
    'movil',
    'celular',
  ]);
  const mobileIdx = findColumnIndex(headers, [
    'telefono/movil',
    'mobile',
    'movil',
    'celular',
  ]);
  const taxIdx = findColumnIndex(headers, [
    'nif',
    'vat',
    'rfc',
    'nit',
    'cif',
    'tax id',
    'tax_id',
    'id fiscal',
    'identificacion fiscal',
  ]);
  const fullAddressIdx = findColumnIndex(headers, [
    'contact_address',
    'direccion completa',
    'address',
    'direccion',
  ]);
  const streetIdx = findColumnIndex(headers, ['street', 'calle']);
  const street2Idx = findColumnIndex(headers, ['street2', 'calle 2', 'colonia']);
  const cityIdx = findColumnIndex(headers, ['ciudad', 'city', 'municipio']);
  const cantonIdx = findColumnIndex(headers, ['canton']);
  const stateIdx = findColumnIndex(headers, ['province', 'provincia', 'state_id', 'state', 'estado']);
  const zipIdx = findColumnIndex(headers, ['zip', 'codigo postal', 'cp', 'c.p.']);
  const countryIdx = findColumnIndex(headers, ['pais', 'country_id', 'country']);
  const termsIdx = findColumnIndex(headers, [
    'condiciones de pago del proveedor',
    'property_supplier_payment_term_id',
    'payment_term',
    'terminos de pago',
    'plazo de pago',
    'condiciones de pago de cliente',
  ]);
  const notesIdx = findColumnIndex(headers, ['comment', 'notas', 'notes']);

  const detectedColumns: string[] = [];
  if (nameIdx !== -1) detectedColumns.push('Nombre');
  if (commercialNameIdx !== -1) detectedColumns.push('Nombre Comercial');
  if (taxIdx !== -1) detectedColumns.push('NIF');
  if (emailIdx !== -1 || emailFEIdx !== -1) detectedColumns.push('Correo');
  if (phoneIdx !== -1 || mobileIdx !== -1) detectedColumns.push('Teléfono');
  if (fullAddressIdx !== -1 || streetIdx !== -1 || cityIdx !== -1 || cantonIdx !== -1 || stateIdx !== -1) {
    detectedColumns.push('Dirección');
  }
  if (termsIdx !== -1) detectedColumns.push('Condiciones de pago');

  const vendors: Vendor[] = [];
  let skippedEmpty = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const get = (idx: number) => (idx >= 0 && idx < r.length ? r[idx].trim() : '');

    const rawName = get(nameIdx);
    if (!rawName) {
      skippedEmpty += 1;
      continue;
    }

    const commercialName = get(commercialNameIdx);
    const name = rawName;
    const contactRaw = get(contactIdx);
    const contactName =
      contactRaw || (commercialName && commercialName.toLowerCase() !== rawName.toLowerCase() ? commercialName : '');

    const email = get(emailIdx) || get(emailFEIdx);
    const phone = cleanPhone(get(phoneIdx) || get(mobileIdx));

    let address = get(fullAddressIdx);
    if (!address) {
      const seen = new Set<string>();
      const parts = [
        get(streetIdx),
        get(street2Idx),
        get(cantonIdx),
        get(cityIdx) ? cleanProvince(get(cityIdx)) : '',
        get(stateIdx) ? cleanProvince(get(stateIdx)) : '',
        get(zipIdx) ? `C.P. ${get(zipIdx)}` : '',
        get(countryIdx),
      ].filter((p) => {
        if (!p) return false;
        const key = p.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      address = parts.join(', ');
    } else {
      address = address.replace(/\s*\n\s*/g, ', ');
    }

    const notesRaw = get(notesIdx).replace(/<[^>]*>/g, '').trim();

    vendors.push({
      id: generateId(),
      companyId,
      name: name.slice(0, 200),
      contactName: contactName.slice(0, 160),
      email: email.slice(0, 200),
      phone: phone.slice(0, 64),
      taxId: get(taxIdx).slice(0, 64),
      address: address.slice(0, 400),
      defaultPaymentTerms: get(termsIdx).slice(0, 120) || 'Net 30 días',
      ...(notesRaw ? { notes: notesRaw.slice(0, 1000) } : {}),
    });
  }

  return { vendors, skippedEmpty, detectedColumns };
}
