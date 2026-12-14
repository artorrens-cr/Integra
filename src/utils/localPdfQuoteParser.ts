import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ExtractedQuoteData } from '../components/QuoteImportModal';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PositionedItem {
  str: string;
  x: number;
  y: number;
}

interface PdfLine {
  y: number;
  text: string;
  items: PositionedItem[];
}

/**
 * Parse both Costa Rican/European numbers (236.239,28 / 1.500 / 2,000)
 * and US numbers (1,250.50 / 25.00).
 */
function parseSmartNumber(raw: string): number | null {
  const cleaned = raw.replace(/[₡$€\s]/g, '').trim();
  if (!cleaned || !/\d/.test(cleaned)) return null;
  if (!/^-?[\d.,]+$/.test(cleaned)) return null;

  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');

  let normalized = cleaned;
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      // European: 1.234,56
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // US: 1,234.56
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    const decimals = cleaned.length - lastComma - 1;
    if (decimals === 2 || decimals === 1) {
      // Likely decimal comma: 125,50
      normalized = cleaned.replace(',', '.');
    } else if (decimals === 3) {
      // Could be 1,000 (qty=1.000 in Odoo) or 1,000 (thousands)
      // Treat as decimal if leading digits are 1-3 and <= 999
      normalized = cleaned.replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastDot > -1) {
    const parts = cleaned.split('.');
    const decimals = cleaned.length - lastDot - 1;
    if (parts.length > 2 || (decimals === 3 && parts[0].length <= 3)) {
      // Likely thousands separator: 236.239 or 1.234.567
      normalized = cleaned.replace(/\./g, '');
    }
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function isSummaryOrHeaderLine(line: string): boolean {
  const lower = line.toLowerCase();
  return (
    /^(descripci[oó]n|impuestos?|llegada\s+prevista|ctd\.?|cantidad|precio\s+unitario|importe|subtotal|importe\s+base|total\b|descuentos?\b|env[ií]o|flete|iva\b|exento|p[aá]gina\s*:|datos\s+para\s+facturaci|direcci[oó]n\s+de\s+env|fecha\s+del\s+pedido|buyer\s*:|vendedor\s*:|referencia\s*:|tel[eé]fono|correo|c[eé]dula|nif\b|nombre\s*:|vigencia|validez|observaciones|notas\b|t[eé]rminos|condiciones|cuenta\s+bancaria|iban\b|sinpe)/i.test(
      lower.trim()
    ) ||
    /\b(subtotal|importe\s+base|total\s+a\s+pagar|total\s+general|gran\s+total|p[aá]gina\s+\d+\s+de\s+\d+)\b/i.test(
      lower
    )
  );
}

function detectUnit(text: string): string {
  const match = text.match(
    /\b(unidades?|unidad|und|u\.?|pzas?|piezas?|cajas?|paq(?:uetes?)?|hrs?|horas?|serv(?:icios?)?|kg|kgs|lt|lts|litros?|mts?|metros?|lotes?|lic(?:encias?)?)\b/i
  );
  if (!match) return 'Unidades';
  const raw = match[1].toLowerCase();
  if (raw.startsWith('unidad') || raw === 'und' || raw.startsWith('u')) return 'Unidades';
  if (raw.startsWith('pza') || raw.startsWith('pieza')) return 'pza';
  if (raw.startsWith('caja')) return 'caja';
  if (raw.startsWith('paq')) return 'paq';
  if (raw.startsWith('hr') || raw.startsWith('hora')) return 'hrs';
  if (raw.startsWith('serv')) return 'serv';
  if (raw.startsWith('kg')) return 'kg';
  if (raw.startsWith('lt') || raw.startsWith('litro')) return 'lt';
  if (raw.startsWith('mt') || raw.startsWith('metro')) return 'mts';
  if (raw.startsWith('lote')) return 'lote';
  if (raw.startsWith('lic')) return 'lic';
  return 'Unidades';
}

function detectTaxPercentFromLine(line: string, fallback: number): number {
  const ivaMatch = line.match(/iva\s*(\d+(?:[.,]\d+)?)\s*%/i);
  if (ivaMatch) return parseSmartNumber(ivaMatch[1]) ?? fallback;
  if (/\bexent[oa]\b/i.test(line)) return 0;
  return fallback;
}

function extractNumericTokens(line: string): { raw: string; value: number; index: number }[] {
  const tokens: { raw: string; value: number; index: number }[] = [];
  // Match currency-prefixed or standalone decimal/grouped numbers, avoiding dates & percentages
  const regex = /(?:[₡$€]\s*)?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,3})?|(?:[₡$€]\s*)?\d+[.,]\d{1,3}/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    const prev = start > 0 ? line[start - 1] : '';
    const next = end < line.length ? line[end] : '';

    // Skip percentages, dates, times, or numbers embedded in SKUs/words
    if (next === '%' || next === '/' || prev === '/' || next === ':' || prev === ':') continue;
    if (/[a-zA-Z]/.test(prev) || /[a-zA-Z]/.test(next)) continue;

    const val = parseSmartNumber(match[0]);
    if (val !== null && val > 0) {
      tokens.push({ raw: match[0], value: val, index: start });
    }
  }
  return tokens;
}

export async function extractQuoteFromLocalPDF(file: File): Promise<ExtractedQuoteData> {
  const buffer = await file.arrayBuffer();
  const pdf = await getDocument({ data: buffer }).promise;

  const allLines: PdfLine[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();

    const items: PositionedItem[] = [];
    for (const rawItem of content.items) {
      if ('str' in rawItem && rawItem.str.trim().length > 0) {
        items.push({
          str: rawItem.str.trim(),
          x: rawItem.transform[4],
          y: rawItem.transform[5],
        });
      }
    }

    // Group items with similar Y coordinate into rows (tolerance: 4px)
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const rows: PdfLine[] = [];

    for (const item of items) {
      let row = rows.find((r) => Math.abs(r.y - item.y) <= 4);
      if (!row) {
        row = { y: item.y, text: '', items: [] };
        rows.push(row);
      }
      row.items.push(item);
    }

    for (const row of rows) {
      row.items.sort((a, b) => a.x - b.x);
      row.text = row.items
        .map((i) => i.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (row.text) allLines.push(row);
    }
  }

  const fullText = allLines.map((l) => l.text).join('\n');
  if (!fullText.trim()) {
    throw new Error(
      'Este PDF parece ser una imagen escaneada sin texto seleccionable. Usa un PDF digital con texto o la versión web con IA.'
    );
  }

  // Detect currency
  const hasColon = /₡|\bcrc\b|colones/i.test(fullText);
  const hasUsd = /\busd\b|d[oó]lares|\$/i.test(fullText);
  const currency = hasUsd && !hasColon ? 'USD' : 'CRC';

  // Detect default IVA percent
  const docIvaMatch = fullText.match(/iva\s*(\d+(?:[.,]\d+)?)\s*%/i);
  const defaultTaxPercent = docIvaMatch ? (parseSmartNumber(docIvaMatch[1]) ?? 13) : 13;

  // Detect metadata
  const emailMatch = fullText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const taxMatch =
    fullText.match(/(?:NIF|C[eé]dula\s+jur[ií]dica|RFC|NIT|Tax\s*ID)\s*:?\s*([0-9A-Za-z-]{6,20})/i);
  const refMatch = fullText.match(
    /(?:Pedido\s+de\s+compra\s+n[°º]?|Cotizaci[oó]n\s*(?:#|n[°º]?|No\.?)|Presupuesto\s*(?:#|n[°º]?)|COT[- ]|OC[- ])\s*([A-Za-z0-9-]{3,24})/i
  );
  const phoneMatch = fullText.match(/(?:\+?506[\s-]?)?\b\d{4}[\s-]?\d{4}\b/);

  // Try to detect vendor name (first plausible header line before "Pedido" / "Descripción")
  let vendorName = '';
  for (const line of allLines.slice(0, 10)) {
    const t = line.text.trim();
    if (t.length < 3 || t.length > 90) continue;
    if (isSummaryOrHeaderLine(t)) continue;
    if (/\d{2}\/\d{2}\/\d{4}/.test(t)) continue;
    vendorName = t;
    break;
  }

  // Extract line items from table rows
  const items: ExtractedQuoteData['items'] = [];

  for (let i = 0; i < allLines.length; i++) {
    const line = allLines[i].text;
    if (isSummaryOrHeaderLine(line)) continue;
    if (/^\d{2}\/\d{2}\/\d{4}(\s+\d{2}:\d{2}(:\d{2})?)?$/.test(line.trim())) continue;

    const numTokens = extractNumericTokens(line);
    if (numTokens.length < 2) continue;

    // Require at least one monetary-looking number (usually the last 1-2 tokens)
    const last = numTokens[numTokens.length - 1];
    const prev = numTokens[numTokens.length - 2];

    let quantity = 1;
    let unitPrice = 0;

    if (numTokens.length >= 3) {
      const qtyCandidate = numTokens[numTokens.length - 3].value;
      const priceCandidate = prev.value;
      const totalCandidate = last.value;

      if (qtyCandidate > 0 && Math.abs(qtyCandidate * priceCandidate - totalCandidate) <= Math.max(2, totalCandidate * 0.03)) {
        quantity = qtyCandidate;
        unitPrice = priceCandidate;
      } else if (priceCandidate > 0 && Math.abs(totalCandidate - priceCandidate) <= 0.05) {
        quantity = qtyCandidate;
        unitPrice = priceCandidate;
      } else {
        quantity = qtyCandidate;
        unitPrice = priceCandidate;
      }
    } else {
      // 2 numeric tokens: either (qty, total) or (unitPrice, total)
      if (Math.abs(prev.value - last.value) <= 0.05) {
        quantity = 1;
        unitPrice = last.value;
      } else if (prev.value <= 1000 && last.value > prev.value) {
        quantity = prev.value;
        unitPrice = last.value / prev.value;
      } else {
        quantity = 1;
        unitPrice = last.value;
      }
    }

    if (unitPrice <= 0) continue;

    // Clean description text by taking everything before the first table metadata/number
    let desc = line
      .replace(/IVA\s*\d+(?:[.,]\d+)?\s*%/gi, '')
      .replace(/\b\d{2}\/\d{2}\/\d{4}(?:\s+\d{2}:\d{2}(?::\d{2})?)?\b/g, '')
      .replace(/[₡$€]\s*[\d.,]+/g, '')
      .trim();

    // Strip trailing numeric columns
    desc = desc
      .replace(/(?:\s+[\d.,]+){1,4}\s*$/, '')
      .replace(/\s+(?:Unidades?|Und|pzas?|cajas?|paq|hrs?|serv|kg|lt|mts?|lote|lic)\s*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (desc.length < 2) continue;

    // Append a short continuation description line right below (e.g., Odoo wraps long descriptions)
    let unit = detectUnit(line);
    const nextLine = allLines[i + 1]?.text || '';
    if (nextLine && !isSummaryOrHeaderLine(nextLine)) {
      const nextNums = extractNumericTokens(nextLine);
      if (nextNums.length === 0 && nextLine.length <= 60) {
        const nextUnitOnly = /^(unidades?|unidad|und|pzas?|piezas?|cajas?|paq(?:uetes?)?|hrs?|horas?|serv(?:icios?)?|kg|lt|lts|mts?|lote|lic)$/i.test(
          nextLine.trim()
        );
        if (nextUnitOnly) {
          unit = detectUnit(nextLine);
        } else if (!/^\d{2}:\d{2}(:\d{2})?$/.test(nextLine.trim())) {
          desc = `${desc} ${nextLine.replace(/\b\d{2}:\d{2}(:\d{2})?\b/g, '').trim()}`.trim();
        }
      }
    }

    const taxPercent = detectTaxPercentFromLine(line, defaultTaxPercent);

    items.push({
      sku: '',
      description: desc.slice(0, 260),
      quantity: Math.round(quantity * 1000) / 1000,
      unit,
      unitPrice: Math.round(unitPrice * 100) / 100,
      discountPercent: 0,
      taxPercent,
    });
  }

  if (items.length === 0) {
    throw new Error(
      'Se leyó el texto del PDF, pero no se pudieron detectar líneas de productos con precio. Puedes agregarlas manualmente o usar la versión web.'
    );
  }

  return {
    vendorName,
    vendorEmail: emailMatch?.[0] || '',
    vendorPhone: phoneMatch?.[0] || '',
    vendorTaxId: taxMatch?.[1] || '',
    reference: refMatch ? refMatch[0].trim() : '',
    currency,
    paymentTerms: '',
    deliveryDate: '',
    shippingCost: 0,
    globalDiscountPercent: 0,
    notes: '',
    items,
  };
}
