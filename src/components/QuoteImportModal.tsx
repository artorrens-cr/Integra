import { useRef, useState } from 'react';
import { AlertCircle, Check, FileText, Image as ImageIcon, Loader2, Upload, X } from 'lucide-react';
import type { CompanyProfile, CurrencyCode, LineItem, Vendor } from '../types';
import { CURRENCY_OPTIONS, formatCurrency, formatPONumber, generateId } from '../utils/format';

export interface ExtractedQuoteData {
  vendorName?: string;
  vendorContact?: string;
  vendorEmail?: string;
  vendorPhone?: string;
  vendorTaxId?: string;
  vendorAddress?: string;
  reference?: string;
  currency?: string;
  paymentTerms?: string;
  deliveryDate?: string;
  shippingCost?: number;
  globalDiscountPercent?: number;
  notes?: string;
  items: {
    sku?: string;
    description: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    discountPercent: number;
    taxPercent: number;
  }[];
}

interface QuoteImportModalProps {
  mode: 'create' | 'populate';
  companies?: CompanyProfile[];
  vendors?: Vendor[];
  onClose: () => void;
  onApply: (data: {
    companyId?: string;
    vendorId?: string;
    vendorName: string;
    vendorContact: string;
    vendorEmail: string;
    vendorPhone: string;
    vendorTaxId: string;
    vendorAddress: string;
    reference: string;
    currency: CurrencyCode;
    paymentTerms: string;
    deliveryDate: string;
    shippingCost: number;
    globalDiscountPercent: number;
    notes: string;
    items: LineItem[];
  }) => void;
}

const VALID_CURRENCIES = new Set(CURRENCY_OPTIONS.map((c) => c.code));

function normalizeDigits(val: string): string {
  return val.replace(/\D/g, '');
}

function normalizeVendorText(val: string): string {
  return val
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(sociedad\s+anonima|s\.?\s*a\.?|s\.?\s*r\.?\s*l\.?|ltda\.?|limitada|s\.?\s*de\s*r\.?\s*l\.?)\b/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findMatchingVendor(extracted: ExtractedQuoteData, vendors: Vendor[]): Vendor | null {
  if (!vendors.length) return null;

  // 1. Exact taxId/NIF/cédula match (digits only)
  const targetTax = normalizeDigits(extracted.vendorTaxId || '');
  if (targetTax.length >= 7) {
    const byTax = vendors.find((v) => normalizeDigits(v.taxId) === targetTax);
    if (byTax) return byTax;
  }

  // 2. Normalized name match (exact or strong inclusion)
  const targetName = normalizeVendorText(extracted.vendorName || '');
  if (targetName.length >= 4) {
    const exact = vendors.find((v) => {
      const n = normalizeVendorText(v.name);
      const c = normalizeVendorText(v.contactName);
      return (n && n === targetName) || (c && c === targetName);
    });
    if (exact) return exact;

    const partial = vendors.find((v) => {
      const n = normalizeVendorText(v.name);
      const c = normalizeVendorText(v.contactName);
      return (
        (n.length >= 5 && (targetName.includes(n) || n.includes(targetName))) ||
        (c.length >= 5 && (targetName.includes(c) || c.includes(targetName)))
      );
    });
    if (partial) return partial;
  }

  // 3. Email match
  const targetEmail = (extracted.vendorEmail || '').trim().toLowerCase();
  if (targetEmail && targetEmail.includes('@')) {
    const byEmail = vendors.find((v) => v.email.trim().toLowerCase() === targetEmail);
    if (byEmail) return byEmail;
  }

  return null;
}

export function QuoteImportModal({
  mode,
  companies = [],
  vendors = [],
  onClose,
  onApply,
}: QuoteImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedQuoteData | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(companies[0]?.id || '');

  const matchedVendor = extracted ? findMatchingVendor(extracted, vendors) : null;

  const processFile = async (file: File) => {
    setError(null);
    const allowedTypes = [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'image/gif',
    ];

    if (!allowedTypes.includes(file.type)) {
      setError('Formato no soportado. Sube un archivo PDF o imagen (PNG, JPG, WEBP).');
      return;
    }

    if (file.size > 12_000_000) {
      setError('El archivo supera el límite de 12 MB.');
      return;
    }

    setFileName(file.name);
    setLoading(true);
    setExtracted(null);

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
        reader.readAsDataURL(file);
      });

      const apiBase = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
      let parsedData: ExtractedQuoteData | null = null;

      try {
        const response = await fetch(`${apiBase}/api/extract-quote`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileBase64: base64,
            mimeType: file.type,
            fileName: file.name,
          }),
        });

        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const payload = (await response.json()) as { data?: ExtractedQuoteData; error?: string };
          if (!response.ok || !payload.data) {
            throw new Error(payload.error || 'No se pudieron extraer los datos del documento.');
          }
          parsedData = payload.data;
        }
      } catch (networkErr) {
        // Only surface real server error if this is not a PDF we can parse locally
        if (file.type !== 'application/pdf') {
          throw networkErr;
        }
      }

      if (!parsedData) {
        if (file.type === 'application/pdf') {
          const { extractQuoteFromLocalPDF } = await import('../utils/localPdfQuoteParser');
          parsedData = await extractQuoteFromLocalPDF(file);
        } else {
          throw new Error(
            'La lectura de fotos e imágenes requiere conexión al servidor web. En la app de Mac puedes subir PDFs digitales con texto.'
          );
        }
      }

      if (!Array.isArray(parsedData.items) || parsedData.items.length === 0) {
        throw new Error('No se encontraron partidas claras en este documento.');
      }

      setExtracted(parsedData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al analizar el archivo.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = () => {
    if (!extracted) return;
    const rawCurrency = (extracted.currency || 'MXN').toUpperCase() as CurrencyCode;
    const currency: CurrencyCode = VALID_CURRENCIES.has(rawCurrency) ? rawCurrency : 'MXN';

    const items: LineItem[] = extracted.items.map((li) => ({
      id: generateId(),
      sku: (li.sku || '').trim(),
      description: (li.description || '').trim(),
      quantity: Math.max(0, Number(li.quantity) || 1),
      unit: (li.unit || 'pza').trim(),
      unitPrice: Math.max(0, Number(li.unitPrice) || 0),
      discountPercent: Math.min(100, Math.max(0, Number(li.discountPercent) || 0)),
      taxPercent: Math.min(100, Math.max(0, Number(li.taxPercent) || 0)),
    }));

    onApply({
      companyId: mode === 'create' ? selectedCompanyId : undefined,
      vendorId: matchedVendor?.id,
      vendorName: matchedVendor?.name || (extracted.vendorName || '').trim(),
      vendorContact: matchedVendor?.contactName || (extracted.vendorContact || '').trim(),
      vendorEmail: matchedVendor?.email || (extracted.vendorEmail || '').trim(),
      vendorPhone: matchedVendor?.phone || (extracted.vendorPhone || '').trim(),
      vendorTaxId: matchedVendor?.taxId || (extracted.vendorTaxId || '').trim(),
      vendorAddress: matchedVendor?.address || (extracted.vendorAddress || '').trim(),
      reference: (extracted.reference || '').trim(),
      currency,
      paymentTerms: matchedVendor?.defaultPaymentTerms || (extracted.paymentTerms || '').trim(),
      deliveryDate: (extracted.deliveryDate || '').trim(),
      shippingCost: Math.max(0, Number(extracted.shippingCost) || 0),
      globalDiscountPercent: Math.min(100, Math.max(0, Number(extracted.globalDiscountPercent) || 0)),
      notes: (extracted.notes || '').trim(),
      items,
    });
  };

  const previewCurrency: CurrencyCode = extracted?.currency &&
    VALID_CURRENCIES.has(extracted.currency.toUpperCase() as CurrencyCode)
    ? (extracted.currency.toUpperCase() as CurrencyCode)
    : 'MXN';

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/25 backdrop-blur-[2px] p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1D1D1F]">
              {mode === 'create'
                ? 'Crear orden desde cotización'
                : 'Leer partidas desde cotización'}
            </h2>
            <p className="text-[12px] text-slate-500 mt-0.5">
              Sube el PDF o una imagen (captura o foto) de la cotización para extraer las líneas automáticamente.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1 text-slate-400 hover:text-[#1D1D1F] rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Upload dropzone */}
          {!extracted && !loading && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void processFile(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
                dragging
                  ? 'border-[#0071E3] bg-[#0071E3]/[0.04]'
                  : 'border-slate-200 hover:border-slate-300 bg-slate-50/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void processFile(file);
                  e.target.value = '';
                }}
              />
              <div className="flex items-center justify-center gap-3 text-slate-400 mb-3">
                <FileText className="h-7 w-7" strokeWidth={1.5} />
                <ImageIcon className="h-7 w-7" strokeWidth={1.5} />
              </div>
              <p className="text-[14px] font-medium text-[#1D1D1F]">
                Arrastra tu PDF o imagen aquí, o haz clic para seleccionar
              </p>
              <p className="mt-1 text-[12px] text-slate-500">
                Formatos aceptados: PDF, PNG, JPG, WEBP · Máximo 12 MB
              </p>
            </div>
          )}

          {/* Loading state */}
          {loading && (
            <div className="py-14 text-center space-y-3">
              <Loader2 className="h-7 w-7 text-[#0071E3] animate-spin mx-auto" />
              <div>
                <p className="text-[14px] font-medium text-[#1D1D1F]">
                  Analizando cotización…
                </p>
                <p className="text-[12px] text-slate-500 mt-0.5 truncate max-w-md mx-auto">
                  {fileName}
                </p>
              </div>
            </div>
          )}

          {/* Error alert */}
          {error && (
            <div className="flex items-start gap-2.5 px-4 py-3 bg-rose-50 border border-rose-200 rounded-lg text-[13px] text-rose-800">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setExtracted(null);
                    fileInputRef.current?.click();
                  }}
                  className="mt-1.5 text-[12px] font-medium text-rose-700 underline hover:text-rose-900"
                >
                  Intentar con otro archivo
                </button>
              </div>
            </div>
          )}

          {/* Extracted Preview */}
          {extracted && !loading && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-emerald-50 border border-emerald-200/80 rounded-lg text-[12.5px] text-emerald-900">
                <span className="flex items-center gap-2 font-medium min-w-0 truncate">
                  <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span className="truncate">
                    {fileName} · {extracted.items.length}{' '}
                    {extracted.items.length === 1 ? 'partida detectada' : 'partidas detectadas'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setExtracted(null);
                    setFileName(null);
                  }}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-800 hover:underline shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Cambiar archivo
                </button>
              </div>

              {mode === 'create' && companies.length > 1 && (
                <div>
                  <label className="block text-[11.5px] font-medium text-slate-500 mb-1">
                    Empresa que emite la orden de compra
                  </label>
                  <select
                    value={selectedCompanyId}
                    onChange={(e) => setSelectedCompanyId(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] bg-white border border-slate-200 rounded-md text-[#1D1D1F]"
                  >
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} — Próximo folio: {formatPONumber(c.poPrefix, c.nextSequence)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px] border border-slate-200 rounded-lg p-3.5 bg-slate-50/50">
                <div>
                  <span className="text-slate-400 block text-[11px]">
                    {matchedVendor ? 'Proveedor vinculado del directorio' : 'Proveedor detectado'}
                  </span>
                  <span className="font-medium text-[#1D1D1F]">
                    {matchedVendor?.name || extracted.vendorName || 'Sin especificar'}
                  </span>
                  {(matchedVendor?.taxId || extracted.vendorTaxId) && (
                    <span className="block text-[11.5px] text-slate-500 tabular-nums">
                      NIF: {matchedVendor?.taxId || extracted.vendorTaxId}
                    </span>
                  )}
                  {matchedVendor?.phone && (
                    <span className="block text-[11.5px] text-slate-500 tabular-nums">
                      Tel: {matchedVendor.phone}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Referencia y moneda</span>
                  <span className="font-medium text-[#1D1D1F]">
                    {extracted.reference || 'Sin folio'} · {previewCurrency}
                  </span>
                  {extracted.paymentTerms && (
                    <span className="block text-[11.5px] text-slate-500">
                      {extracted.paymentTerms}
                    </span>
                  )}
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[12px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                      <tr>
                        <th className="py-2 pl-3 pr-2">Descripción</th>
                        <th className="py-2 px-2 text-right">Cant.</th>
                        <th className="py-2 px-2 text-right">P. unit.</th>
                        <th className="py-2 pl-2 pr-3 text-right">IVA</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {extracted.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="py-2 pl-3 pr-2 text-[#1D1D1F]">
                            <div className="font-medium leading-snug">{item.description}</div>
                            {item.sku && (
                              <div className="text-[10.5px] text-slate-400 tabular-nums">
                                {item.sku}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums text-slate-700 whitespace-nowrap">
                            {item.quantity} {item.unit}
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums text-[#1D1D1F] whitespace-nowrap">
                            {formatCurrency(item.unitPrice, previewCurrency)}
                          </td>
                          <td className="py-2 pl-2 pr-3 text-right tabular-nums text-slate-500 whitespace-nowrap">
                            {item.taxPercent}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-[13px] font-medium text-slate-600 hover:bg-slate-100 rounded-md"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!extracted || loading}
            onClick={handleConfirm}
            className="px-4 py-2 text-[13px] font-medium text-white bg-[#0071E3] hover:bg-[#0062C4] disabled:opacity-40 disabled:cursor-not-allowed rounded-md"
          >
            {mode === 'create' ? 'Crear orden de compra' : 'Aplicar a esta orden'}
          </button>
        </div>
      </div>
    </div>
  );
}
