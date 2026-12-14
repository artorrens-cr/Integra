import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileUp,
  PackagePlus,
  Plus,
  Printer,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type {
  CatalogItem,
  CompanyProfile,
  CurrencyCode,
  LineItem,
  POStatus,
  PurchaseOrder,
  Vendor,
} from '../types';
import {
  buildPOSummaryText,
  calculateLineSubtotal,
  calculatePOTotals,
  CURRENCY_OPTIONS,
  exportPOItemsCSV,
  formatCurrency,
  generateId,
  PAYMENT_TERMS_OPTIONS,
  STATUS_LABELS,
  UNIT_OPTIONS,
} from '../utils/format';
import { PODocumentPreview } from './PODocumentPreview';
import { QuoteImportModal } from './QuoteImportModal';

export type EditorPaneMode = 'editar' | 'dividida' | 'previa';

interface POEditorProps {
  order: PurchaseOrder;
  company: CompanyProfile;
  companies: CompanyProfile[];
  vendors: Vendor[];
  catalog: CatalogItem[];
  paneMode: EditorPaneMode;
  onChange: (updated: PurchaseOrder) => void;
  onSwitchCompany: (companyId: string) => void;
  onSaveVendorFromOrder: (vendor: Omit<Vendor, 'id'>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function POEditor({
  order,
  company,
  companies,
  vendors,
  catalog,
  paneMode,
  onChange,
  onSwitchCompany,
  onSaveVendorFromOrder,
  onDuplicate,
  onDelete,
}: POEditorProps) {
  const [showCatalogPicker, setShowCatalogPicker] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [savedVendorNotice, setSavedVendorNotice] = useState(false);

  const totals = calculatePOTotals(order);

  const updateField = <K extends keyof PurchaseOrder>(key: K, value: PurchaseOrder[K]) => {
    onChange({
      ...order,
      [key]: value,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSelectVendor = (vendorId: string) => {
    if (!vendorId) {
      updateField('vendorId', undefined);
      return;
    }
    const vendor = vendors.find((v) => v.id === vendorId);
    if (!vendor) return;
    onChange({
      ...order,
      vendorId: vendor.id,
      vendorName: vendor.name,
      vendorContact: vendor.contactName,
      vendorEmail: vendor.email,
      vendorPhone: vendor.phone,
      vendorTaxId: vendor.taxId,
      vendorAddress: vendor.address,
      paymentTerms: vendor.defaultPaymentTerms || order.paymentTerms,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSaveVendorQuick = () => {
    if (!order.vendorName.trim()) return;
    onSaveVendorFromOrder({
      name: order.vendorName.trim(),
      contactName: order.vendorContact.trim(),
      email: order.vendorEmail.trim(),
      phone: order.vendorPhone.trim(),
      taxId: order.vendorTaxId.trim(),
      address: order.vendorAddress.trim(),
      defaultPaymentTerms: order.paymentTerms,
    });
    setSavedVendorNotice(true);
    window.setTimeout(() => setSavedVendorNotice(false), 2200);
  };

  const updateLineItem = (id: string, patch: Partial<LineItem>) => {
    const items = order.items.map((item) => (item.id === id ? { ...item, ...patch } : item));
    updateField('items', items);
  };

  const addBlankLine = () => {
    const newItem: LineItem = {
      id: generateId(),
      sku: '',
      description: '',
      quantity: 1,
      unit: 'pza',
      unitPrice: 0,
      discountPercent: 0,
      taxPercent: company.defaultTaxPercent ?? 16,
    };
    updateField('items', [...order.items, newItem]);
  };

  const addFromCatalog = (cat: CatalogItem) => {
    const newItem: LineItem = {
      id: generateId(),
      sku: cat.sku,
      description: cat.description,
      quantity: 1,
      unit: cat.unit,
      unitPrice: cat.unitPrice,
      discountPercent: 0,
      taxPercent: cat.taxPercent,
    };
    updateField('items', [...order.items, newItem]);
    setShowCatalogPicker(false);
  };

  const removeLine = (id: string) => {
    updateField(
      'items',
      order.items.filter((item) => item.id !== id)
    );
  };

  const handleCopySummary = async () => {
    const text = buildPOSummaryText(order);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 2000);
  };

  const inputClass =
    'w-full px-2.5 py-1.5 text-[13px] bg-white border border-slate-200 rounded-md text-[#1D1D1F] placeholder:text-slate-400 transition-colors hover:border-slate-300';
  const labelClass = 'block text-[11.5px] font-medium text-slate-500 mb-1';

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* Left Form Pane */}
      {paneMode !== 'previa' && (
        <div
          className={`no-print overflow-y-auto bg-[#F9FAFB] border-r border-slate-200/80 ${
            paneMode === 'dividida' ? 'w-full lg:w-[46%] xl:w-[44%] shrink-0' : 'flex-1'
          }`}
        >
          <div className={`${paneMode === 'editar' ? 'max-w-[920px]' : 'max-w-none'} mx-auto p-6 space-y-6 pb-20`}>
            {/* Section: Metadata */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-[#1D1D1F]">Datos de la orden</h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11.5px] font-medium text-slate-600 hover:text-[#1D1D1F] hover:bg-slate-200/60 rounded transition-colors whitespace-nowrap"
                  >
                    {copiedSummary ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedSummary ? 'Copiado' : 'Copiar resumen'}
                  </button>
                  <button
                    type="button"
                    onClick={() => exportPOItemsCSV(order)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11.5px] font-medium text-slate-600 hover:text-[#1D1D1F] hover:bg-slate-200/60 rounded transition-colors whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </button>
                </div>
              </div>

              {companies.length > 1 && (
                <div>
                  <label className={labelClass}>Empresa emisora</label>
                  <select
                    value={order.companyId}
                    onChange={(e) => onSwitchCompany(e.target.value)}
                    className={inputClass}
                  >
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.poPrefix})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelClass}>Número de folio</label>
                  <input
                    type="text"
                    value={order.poNumber}
                    onChange={(e) => updateField('poNumber', e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Estado</label>
                  <select
                    value={order.status}
                    onChange={(e) => updateField('status', e.target.value as POStatus)}
                    className={inputClass}
                  >
                    {Object.entries(STATUS_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className={labelClass}>Moneda</label>
                  <select
                    value={order.currency}
                    onChange={(e) => updateField('currency', e.target.value as CurrencyCode)}
                    className={inputClass}
                  >
                    {CURRENCY_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.code} ({opt.symbol})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Fecha de emisión</label>
                  <input
                    type="date"
                    value={order.issueDate}
                    onChange={(e) => updateField('issueDate', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Entrega esperada</label>
                  <input
                    type="date"
                    value={order.deliveryDate}
                    onChange={(e) => updateField('deliveryDate', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className={labelClass}>Términos de pago</label>
                  <select
                    value={order.paymentTerms}
                    onChange={(e) => updateField('paymentTerms', e.target.value)}
                    className={inputClass}
                  >
                    {PAYMENT_TERMS_OPTIONS.map((term) => (
                      <option key={term} value={term}>
                        {term}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className={labelClass}>Referencia / Proyecto / Centro de costo</label>
                <input
                  type="text"
                  value={order.reference}
                  onChange={(e) => updateField('reference', e.target.value)}
                  placeholder="Ej. REQ-210 · Equipamiento oficina"
                  className={inputClass}
                />
              </div>
            </section>

            <hr className="border-slate-200/80" />

            {/* Section: Vendor */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[13px] font-semibold text-[#1D1D1F]">Proveedor</h2>
                {!order.vendorId && order.vendorName.trim() && (
                  <button
                    type="button"
                    onClick={handleSaveVendorQuick}
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#0071E3] hover:underline"
                  >
                    {savedVendorNotice ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Guardado en directorio
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-3.5 w-3.5" />
                        Guardar en directorio
                      </>
                    )}
                  </button>
                )}
              </div>

              {vendors.length > 0 && (
                <div>
                  <select
                    value={order.vendorId || ''}
                    onChange={(e) => handleSelectVendor(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Seleccionar proveedor guardado...</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} {v.contactName ? `— ${v.contactName}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className={labelClass}>Razón social o nombre comercial</label>
                  <input
                    type="text"
                    value={order.vendorName}
                    onChange={(e) => updateField('vendorName', e.target.value)}
                    placeholder="Ej. Suministros del Norte S.A."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Contacto</label>
                  <input
                    type="text"
                    value={order.vendorContact}
                    onChange={(e) => updateField('vendorContact', e.target.value)}
                    placeholder="Nombre del ejecutivo"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>ID Fiscal / RFC / NIT</label>
                  <input
                    type="text"
                    value={order.vendorTaxId}
                    onChange={(e) => updateField('vendorTaxId', e.target.value)}
                    placeholder="Ej. TRP1408225A1"
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Correo electrónico</label>
                  <input
                    type="email"
                    value={order.vendorEmail}
                    onChange={(e) => updateField('vendorEmail', e.target.value)}
                    placeholder="ventas@proveedor.com"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Teléfono</label>
                  <input
                    type="text"
                    value={order.vendorPhone}
                    onChange={(e) => updateField('vendorPhone', e.target.value)}
                    placeholder="+52 ..."
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Dirección del proveedor</label>
                  <input
                    type="text"
                    value={order.vendorAddress}
                    onChange={(e) => updateField('vendorAddress', e.target.value)}
                    placeholder="Calle, número, ciudad, código postal"
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            <hr className="border-slate-200/80" />

            {/* Section: Line Items */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[13px] font-semibold text-[#1D1D1F]">
                  Partidas ({order.items.length})
                </h2>
                <div className="flex items-center gap-2 relative">
                  <button
                    type="button"
                    onClick={() => setShowQuoteModal(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <FileUp className="h-3.5 w-3.5 text-slate-500" />
                    Leer cotización
                  </button>
                  {catalog.length > 0 && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowCatalogPicker((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
                      >
                        <PackagePlus className="h-3.5 w-3.5 text-slate-500" />
                        Del catálogo
                      </button>
                      {showCatalogPicker && (
                        <>
                          <div
                            className="fixed inset-0 z-20"
                            onClick={() => setShowCatalogPicker(false)}
                          />
                          <div className="absolute right-0 top-9 z-30 w-72 bg-white border border-slate-200 rounded-lg shadow-lg py-1 max-h-64 overflow-y-auto">
                            {catalog.map((cat) => (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => addFromCatalog(cat)}
                                className="w-full px-3 py-2 text-left hover:bg-slate-50 transition-colors border-b border-slate-50 last:border-0"
                              >
                                <div className="text-[12.5px] font-medium text-[#1D1D1F] truncate">
                                  {cat.description}
                                </div>
                                <div className="text-[11px] text-slate-500 flex items-center justify-between mt-0.5 font-mono tabular-nums">
                                  <span>{cat.sku} · {cat.unit}</span>
                                  <span>{formatCurrency(cat.unitPrice, order.currency)}</span>
                                </div>
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={addBlankLine}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium text-white bg-[#0071E3] rounded-md hover:bg-[#0062C4] transition-colors whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar partida
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {order.items.length === 0 ? (
                  <div className="border border-dashed border-slate-300 rounded-lg py-8 text-center text-[13px] text-slate-500">
                    No hay partidas todavía. Agrega un artículo manual o selecciónalo desde tu catálogo.
                  </div>
                ) : (
                  order.items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5"
                    >
                      <div className="flex items-start gap-2">
                        <span className="text-[11px] font-mono text-slate-400 pt-2 w-5 shrink-0 tabular-nums">
                          {idx + 1}.
                        </span>
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-4 gap-2">
                          <div className="sm:col-span-1">
                            <input
                              type="text"
                              value={item.sku}
                              onChange={(e) => updateLineItem(item.id, { sku: e.target.value })}
                              placeholder="SKU"
                              aria-label="Código SKU"
                              className={`${inputClass} font-mono text-[12px]`}
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <input
                              type="text"
                              value={item.description}
                              onChange={(e) =>
                                updateLineItem(item.id, { description: e.target.value })
                              }
                              placeholder="Descripción del artículo o servicio"
                              aria-label="Descripción"
                              className={inputClass}
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeLine(item.id)}
                          aria-label="Eliminar partida"
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="pl-7 grid grid-cols-2 sm:grid-cols-5 gap-2 items-end">
                        <div>
                          <label className="block text-[10.5px] text-slate-400 mb-0.5">Cant.</label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={item.quantity}
                            onChange={(e) =>
                              updateLineItem(item.id, {
                                quantity: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className={`${inputClass} font-mono text-right tabular-nums text-[12px]`}
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] text-slate-400 mb-0.5">Unidad</label>
                          <select
                            value={item.unit}
                            onChange={(e) => updateLineItem(item.id, { unit: e.target.value })}
                            className={`${inputClass} text-[12px]`}
                          >
                            {UNIT_OPTIONS.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10.5px] text-slate-400 mb-0.5">Precio unit.</label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={item.unitPrice}
                            onChange={(e) =>
                              updateLineItem(item.id, {
                                unitPrice: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className={`${inputClass} font-mono text-right tabular-nums text-[12px]`}
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] text-slate-400 mb-0.5">Desc. %</label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="any"
                            value={item.discountPercent}
                            onChange={(e) =>
                              updateLineItem(item.id, {
                                discountPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                              })
                            }
                            className={`${inputClass} font-mono text-right tabular-nums text-[12px]`}
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] text-slate-400 mb-0.5">IVA %</label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="any"
                            value={item.taxPercent}
                            onChange={(e) =>
                              updateLineItem(item.id, {
                                taxPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                              })
                            }
                            className={`${inputClass} font-mono text-right tabular-nums text-[12px]`}
                          />
                        </div>
                      </div>

                      <div className="pl-7 pt-1 flex items-center justify-end text-[12px] text-slate-500">
                        <span>Importe neto:&nbsp;</span>
                        <span className="font-mono font-medium text-[#1D1D1F] tabular-nums">
                          {formatCurrency(calculateLineSubtotal(item), order.currency)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            <hr className="border-slate-200/80" />

            {/* Section: Adjustments & Notes */}
            <section className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Descuento global (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={order.globalDiscountPercent}
                    onChange={(e) =>
                      updateField(
                        'globalDiscountPercent',
                        Math.min(100, Math.max(0, Number(e.target.value) || 0))
                      )
                    }
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Envío / flete ({order.currency})</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={order.shippingCost}
                    onChange={(e) =>
                      updateField('shippingCost', Math.max(0, Number(e.target.value) || 0))
                    }
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Dirección de entrega</label>
                <input
                  type="text"
                  value={order.shipToAddress}
                  onChange={(e) => updateField('shipToAddress', e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Notas para el proveedor</label>
                <textarea
                  rows={2}
                  value={order.notes}
                  onChange={(e) => updateField('notes', e.target.value)}
                  className={`${inputClass} resize-none`}
                />
              </div>

              <div>
                <label className={labelClass}>Términos y condiciones</label>
                <textarea
                  rows={2}
                  value={order.terms}
                  onChange={(e) => updateField('terms', e.target.value)}
                  className={`${inputClass} resize-none`}
                />
              </div>

              <div>
                <label className={labelClass}>Autorizado por</label>
                <input
                  type="text"
                  value={order.authorizedBy}
                  onChange={(e) => updateField('authorizedBy', e.target.value)}
                  className={inputClass}
                />
              </div>
            </section>

            {/* Compact Totals & Danger Actions */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-[12px]">
                <button
                  type="button"
                  onClick={onDuplicate}
                  className="text-slate-600 hover:text-[#1D1D1F] font-medium"
                >
                  Duplicar
                </button>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={onDelete}
                  className="text-rose-600 hover:text-rose-700 font-medium"
                >
                  Eliminar orden
                </button>
              </div>
              <div className="text-right tabular-nums">
                <p className="text-[11px] text-slate-500">Total estimado</p>
                <p className="font-mono text-[18px] font-semibold text-[#1D1D1F]">
                  {formatCurrency(totals.grandTotal, order.currency)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Right Live Document Preview Pane */}
      {paneMode !== 'editar' && (
        <div className="print-only-container flex-1 overflow-y-auto bg-[#E8EAEE] p-5 sm:p-8">
          <div className="no-print max-w-[816px] mx-auto mb-3 flex items-center justify-between text-[12px] text-slate-500">
            <span>Vista previa en tamaño Carta · Lista para imprimir o guardar como PDF</span>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-medium text-[#1D1D1F] bg-white border border-slate-300/80 rounded-md hover:bg-slate-50 transition-colors"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir / PDF
            </button>
          </div>
          <PODocumentPreview order={order} company={company} />
        </div>
      )}

      {showQuoteModal && (
        <QuoteImportModal
          mode="populate"
          onClose={() => setShowQuoteModal(false)}
          onApply={(data) => {
            onChange({
              ...order,
              vendorName: data.vendorName || order.vendorName,
              vendorContact: data.vendorContact || order.vendorContact,
              vendorEmail: data.vendorEmail || order.vendorEmail,
              vendorPhone: data.vendorPhone || order.vendorPhone,
              vendorTaxId: data.vendorTaxId || order.vendorTaxId,
              vendorAddress: data.vendorAddress || order.vendorAddress,
              reference: data.reference || order.reference,
              currency: data.currency || order.currency,
              paymentTerms: data.paymentTerms || order.paymentTerms,
              deliveryDate: data.deliveryDate || order.deliveryDate,
              shippingCost: data.shippingCost || order.shippingCost,
              globalDiscountPercent: data.globalDiscountPercent || order.globalDiscountPercent,
              notes: data.notes || order.notes,
              items: data.items,
              updatedAt: new Date().toISOString(),
            });
            setShowQuoteModal(false);
          }}
        />
      )}
    </div>
  );
}
