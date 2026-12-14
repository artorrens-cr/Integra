import { Phone } from 'lucide-react';
import type { CompanyProfile, PurchaseOrder } from '../types';
import { calculateLineSubtotal, calculatePOTotals, formatCurrency } from '../utils/format';

interface PODocumentPreviewProps {
  order: PurchaseOrder;
  company: CompanyProfile;
}

function formatNumericDate(isoDate: string): string {
  if (!isoDate) return '—';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function formatPlainAmount(amount: number, currency: PurchaseOrder['currency']): string {
  const locale = currency === 'CRC' || currency === 'EUR' ? 'es-CR' : 'en-US';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatQuantity(qty: number, currency: PurchaseOrder['currency']): string {
  const locale = currency === 'CRC' || currency === 'EUR' ? 'es-CR' : 'en-US';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: Number.isInteger(qty) ? 3 : 2,
    maximumFractionDigits: 3,
  }).format(qty);
}

export function PODocumentPreview({ order, company }: PODocumentPreviewProps) {
  const totals = calculatePOTotals(order);

  // Determine representative tax percentages for Odoo-style summary row
  const uniqueTaxRates = Array.from(
    new Set(order.items.map((item) => item.taxPercent).filter((r) => r > 0))
  );
  const taxLabel =
    uniqueTaxRates.length === 1 ? `IVA ${uniqueTaxRates[0]}%` : 'Impuestos';

  const taxableBase = Math.max(0, totals.subtotal - totals.lineDiscounts - totals.globalDiscount);

  return (
    <div className="po-paper-sheet mx-auto w-full max-w-[816px] min-h-[1056px] bg-white text-[#1D1D1F] shadow-[0_1px_3px_rgba(0,0,0,0.06),0_12px_32px_rgba(0,0,0,0.05)] border border-black/[0.06] rounded-[4px] px-10 py-9 sm:px-12 sm:py-10 flex flex-col justify-between">
      <div>
        {/* Top Company Header (Odoo style) */}
        <div className="pb-4 border-b border-slate-300/90 flex items-start justify-between gap-6">
          <div className="flex items-start gap-4 min-w-0">
            {company.logoDataUrl && (
              <img
                src={company.logoDataUrl}
                alt={company.name}
                className="h-12 max-w-[140px] object-contain shrink-0"
              />
            )}
            <div className="text-[12.5px] leading-snug text-[#2B2B2E]">
              <p className="font-normal uppercase tracking-[0.01em] text-[#1D1D1F]">
                {company.name || 'Mi Empresa'}
              </p>
              {company.address && (
                <p className="mt-0.5 text-[#3A3A3D] whitespace-pre-line max-w-[380px]">
                  {company.address}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Addresses Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-8 pb-7 text-[12.5px] leading-snug text-[#2B2B2E]">
          {/* Left: Shipping Address */}
          <div className="space-y-0.5">
            <p className="font-semibold text-[#1D1D1F] mb-1">Dirección de envío</p>
            <p className="uppercase">{company.name || 'Mi Empresa'}</p>
            {(order.shipToAddress || company.shippingAddress || company.address) && (
              <p className="whitespace-pre-line max-w-[320px]">
                {order.shipToAddress || company.shippingAddress || company.address}
              </p>
            )}
            {company.phone && (
              <p className="flex items-center gap-1.5 pt-0.5 tabular-nums">
                <Phone className="h-3 w-3 text-[#2B2B2E] fill-[#2B2B2E]" />
                <span>{company.phone}</span>
              </p>
            )}
          </div>

          {/* Right: Vendor Details */}
          <div className="sm:pl-8 space-y-0.5">
            <p className="uppercase text-[#1D1D1F]">
              {order.vendorName || 'Sin proveedor asignado'}
            </p>
            {order.vendorContact && <p>Atención: {order.vendorContact}</p>}
            {order.vendorAddress && (
              <p className="whitespace-pre-line max-w-[320px]">{order.vendorAddress}</p>
            )}
            {order.vendorPhone && (
              <p className="flex items-center gap-1.5 pt-0.5 tabular-nums">
                <Phone className="h-3 w-3 text-[#2B2B2E] fill-[#2B2B2E]" />
                <span>{order.vendorPhone}</span>
              </p>
            )}
            {order.vendorTaxId && (
              <p className="pt-0.5 tabular-nums">NIF: {order.vendorTaxId}</p>
            )}
            {order.vendorEmail && <p className="pt-0.5">{order.vendorEmail}</p>}
          </div>
        </div>

        {/* Odoo Document Title */}
        <h1 className="text-[26px] sm:text-[28px] font-normal tracking-[-0.015em] text-[#2F7FA3] leading-tight mt-2">
          Pedido de compra n°{order.poNumber || 'BORRADOR'}
        </h1>

        {/* Metadata Strip */}
        <div className="mt-5 flex flex-wrap items-start gap-x-12 gap-y-3 text-[12.5px]">
          <div>
            <p className="font-semibold text-[#1D1D1F]">Buyer:</p>
            <p className="mt-0.5 text-[#2B2B2E]">
              {order.authorizedBy || company.defaultAuthorizedBy || '—'}
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#1D1D1F]">Fecha del pedido:</p>
            <p className="mt-0.5 text-[#2B2B2E] tabular-nums">
              {formatNumericDate(order.issueDate)}
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#1D1D1F]">Llegada prevista:</p>
            <p className="mt-0.5 text-[#2B2B2E] tabular-nums">
              {formatNumericDate(order.deliveryDate)}
            </p>
          </div>
          {order.reference && (
            <div>
              <p className="font-semibold text-[#1D1D1F]">Referencia:</p>
              <p className="mt-0.5 text-[#2B2B2E]">{order.reference}</p>
            </div>
          )}
        </div>

        {/* Items Table (Odoo style) */}
        <div className="mt-7">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-700 text-[12px] font-semibold text-[#1D1D1F]">
                <th className="py-2 pr-3 w-[44%]">Descripción</th>
                <th className="py-2 px-2 text-right w-[12%]">Ctd.</th>
                <th className="py-2 px-2 text-right w-[15%]">
                  Precio
                  <br />
                  unitario
                </th>
                <th className="py-2 px-2 text-right w-[13%]">Impuestos</th>
                <th className="py-2 pl-2 text-right w-[16%]">Importe</th>
              </tr>
            </thead>
            <tbody className="text-[12px] text-[#2B2B2E]">
              {order.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400 border-b border-slate-200">
                    Agrega artículos o servicios para completar esta orden de compra.
                  </td>
                </tr>
              ) : (
                order.items.map((item) => (
                  <tr key={item.id} className="align-top border-b border-slate-200/80">
                    <td className="py-2.5 pr-3 leading-snug">
                      <div>
                        {item.sku ? `${item.sku} ` : ''}
                        {item.description || 'Artículo sin descripción'}
                      </div>
                      {item.discountPercent > 0 && (
                        <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          Descuento: {item.discountPercent}%
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">
                      <div>{formatQuantity(item.quantity, order.currency)}</div>
                      <div className="text-[11.5px] text-[#3A3A3D]">{item.unit}</div>
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">
                      {formatPlainAmount(item.unitPrice, order.currency)}
                    </td>
                    <td className="py-2.5 px-2 text-right whitespace-nowrap tabular-nums">
                      {item.taxPercent > 0 ? `IVA ${item.taxPercent}%` : 'Exento'}
                    </td>
                    <td className="py-2.5 pl-2 text-right tabular-nums whitespace-nowrap text-[#1D1D1F]">
                      {formatCurrency(calculateLineSubtotal(item), order.currency)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Right-Aligned Totals Block (Odoo exact style) */}
        <div className="mt-4 flex justify-end">
          <div className="w-full sm:w-[270px] text-[12.5px] tabular-nums">
            <div className="pt-2 pb-1.5 border-t border-slate-700 flex items-center justify-between gap-4">
              <span className="font-semibold text-[#1D1D1F]">Importe base</span>
              <span className="text-[#1D1D1F]">
                {formatCurrency(taxableBase, order.currency)}
              </span>
            </div>

            {(totals.lineDiscounts > 0 || totals.globalDiscount > 0) && (
              <div className="py-1 flex items-center justify-between gap-4 text-slate-600">
                <span>Descuentos</span>
                <span>
                  −{formatCurrency(totals.lineDiscounts + totals.globalDiscount, order.currency)}
                </span>
              </div>
            )}

            <div className="py-1.5 border-t border-slate-200 flex items-start justify-between gap-4">
              <div>
                <p className="text-[#2B2B2E]">{taxLabel}</p>
                <p className="text-[11.5px] text-[#3A3A3D]">
                  el {formatCurrency(taxableBase, order.currency)}
                </p>
              </div>
              <span className="text-[#2B2B2E]">
                {formatCurrency(totals.taxTotal, order.currency)}
              </span>
            </div>

            {totals.shipping > 0 && (
              <div className="py-1 border-t border-slate-200 flex items-center justify-between gap-4">
                <span className="text-[#2B2B2E]">Envío / flete</span>
                <span className="text-[#2B2B2E]">
                  {formatCurrency(totals.shipping, order.currency)}
                </span>
              </div>
            )}

            <div className="pt-2 mt-1 border-t border-slate-700 flex items-center justify-between gap-4">
              <span className="font-semibold text-[#1D1D1F]">Total</span>
              <span className="font-semibold text-[#1D1D1F]">
                {formatCurrency(totals.grandTotal, order.currency)}
              </span>
            </div>
          </div>
        </div>

        {/* Billing Information (Odoo bottom-left block) */}
        <div className="mt-8 text-[12px] leading-relaxed text-[#2B2B2E] space-y-4">
          <div>
            <p className="mb-3">Datos para facturación.</p>
            <div className="space-y-0.5">
              <p>Nombre: {company.name || '—'}</p>
              {company.taxId && <p className="tabular-nums">Cédula jurídica: {company.taxId}</p>}
              {company.email && <p>Correo para facturas: {company.email}</p>}
              {company.address && <p>Dirección: {company.address}</p>}
              {company.phone && <p className="tabular-nums">Teléfono: {company.phone}</p>}
            </div>
          </div>

          {order.notes && (
            <div className="pt-2 max-w-[520px] whitespace-pre-line text-[11.5px] text-[#3A3A3D]">
              {order.notes}
            </div>
          )}

          {order.terms && (
            <div className="max-w-[520px] whitespace-pre-line text-[11px] text-slate-500">
              {order.terms}
            </div>
          )}
        </div>
      </div>

      {/* Odoo Double-Rule Footer */}
      <div className="pt-10 mt-10">
        <div className="border-t-2 border-slate-900 pt-1">
          <div className="border-t border-slate-700 pt-2 text-center text-[11.5px] text-[#2B2B2E]">
            Página: 1 de 1
          </div>
        </div>
      </div>
    </div>
  );
}
