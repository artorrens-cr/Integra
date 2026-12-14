import type { CompanyProfile, PurchaseOrder } from '../types';
import {
  calculateLineSubtotal,
  calculatePOTotals,
  formatCurrency,
  formatDate,
  STATUS_LABELS,
} from '../utils/format';

interface PODocumentPreviewProps {
  order: PurchaseOrder;
  company: CompanyProfile;
}

export function PODocumentPreview({ order, company }: PODocumentPreviewProps) {
  const totals = calculatePOTotals(order);
  const companyInitial = (company.name || 'E').trim().charAt(0).toUpperCase();

  return (
    <div className="po-paper-sheet mx-auto w-full max-w-[816px] min-h-[1056px] bg-white text-[#1D1D1F] shadow-[0_1px_3px_rgba(0,0,0,0.06),0_12px_32px_rgba(0,0,0,0.05)] border border-black/[0.06] rounded-[4px] p-10 sm:p-12 flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="flex items-start justify-between gap-8 pb-8 border-b border-slate-200">
          <div className="flex items-start gap-4 min-w-0">
            {company.logoDataUrl ? (
              <img
                src={company.logoDataUrl}
                alt={company.name}
                className="h-12 w-12 object-contain rounded-md border border-slate-200 bg-white shrink-0"
              />
            ) : (
              <div className="h-12 w-12 rounded-md bg-[#1D1D1F] text-white flex items-center justify-center text-lg font-semibold shrink-0">
                {companyInitial}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F] leading-snug">
                {company.name || 'Mi Empresa'}
              </h1>
              {company.taxId && (
                <p className="text-[12px] text-slate-500 mt-0.5 font-mono tabular-nums">
                  ID Fiscal: {company.taxId}
                </p>
              )}
              {company.address && (
                <p className="text-[12px] text-slate-500 mt-1 max-w-[320px] leading-relaxed">
                  {company.address}
                </p>
              )}
              <p className="text-[12px] text-slate-500 mt-0.5">
                {[company.email, company.phone].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#1D1D1F] leading-none">
              Orden de compra
            </h2>
            <p className="mt-2 font-mono text-[15px] font-medium text-[#0071E3] tabular-nums">
              {order.poNumber || 'BORRADOR'}
            </p>
            <div className="mt-3 space-y-1 text-[12px] text-slate-600 tabular-nums">
              <div className="flex items-center justify-end gap-3">
                <span className="text-slate-400">Emisión</span>
                <span className="font-medium text-[#1D1D1F]">{formatDate(order.issueDate)}</span>
              </div>
              <div className="flex items-center justify-end gap-3">
                <span className="text-slate-400">Entrega</span>
                <span className="font-medium text-[#1D1D1F]">{formatDate(order.deliveryDate)}</span>
              </div>
              <div className="flex items-center justify-end gap-3">
                <span className="text-slate-400">Estado</span>
                <span className="font-medium text-[#1D1D1F]">{STATUS_LABELS[order.status]}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Vendor & Delivery Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 py-7 border-b border-slate-200">
          <div>
            <p className="text-[11px] font-semibold text-slate-400 tracking-[0.02em] mb-2">
              Proveedor
            </p>
            <p className="text-[14px] font-semibold text-[#1D1D1F]">
              {order.vendorName || 'Sin proveedor asignado'}
            </p>
            {order.vendorContact && (
              <p className="text-[12px] text-slate-600 mt-1">Atención: {order.vendorContact}</p>
            )}
            {order.vendorTaxId && (
              <p className="text-[12px] text-slate-500 mt-0.5 font-mono tabular-nums">
                ID Fiscal: {order.vendorTaxId}
              </p>
            )}
            {order.vendorAddress && (
              <p className="text-[12px] text-slate-500 mt-1 leading-relaxed">
                {order.vendorAddress}
              </p>
            )}
            {(order.vendorEmail || order.vendorPhone) && (
              <p className="text-[12px] text-slate-500 mt-1">
                {[order.vendorEmail, order.vendorPhone].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>

          <div>
            <p className="text-[11px] font-semibold text-slate-400 tracking-[0.02em] mb-2">
              Entregar en y condiciones
            </p>
            <p className="text-[12px] text-[#1D1D1F] leading-relaxed">
              {order.shipToAddress || company.shippingAddress || company.address || 'Dirección por confirmar'}
            </p>
            <div className="mt-3 pt-3 border-t border-slate-100 space-y-1 text-[12px]">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400">Términos de pago</span>
                <span className="font-medium text-[#1D1D1F]">{order.paymentTerms || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400">Moneda</span>
                <span className="font-mono font-medium text-[#1D1D1F]">{order.currency}</span>
              </div>
              {order.reference && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-400">Referencia</span>
                  <span className="font-medium text-[#1D1D1F] text-right">{order.reference}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="mt-7">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-300 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 pr-3 w-[14%]">Código</th>
                <th className="py-2.5 px-2 w-[40%]">Descripción</th>
                <th className="py-2.5 px-2 text-right w-[12%]">Cant.</th>
                <th className="py-2.5 px-2 text-right w-[14%]">P. unit.</th>
                <th className="py-2.5 px-2 text-right w-[8%]">Desc.</th>
                <th className="py-2.5 pl-2 text-right w-[12%]">Importe</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150 text-[12.5px]">
              {order.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Agrega artículos o servicios para completar esta orden de compra.
                  </td>
                </tr>
              ) : (
                order.items.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="py-3 pr-3 font-mono text-[11.5px] text-slate-500 tabular-nums">
                      {item.sku || '—'}
                    </td>
                    <td className="py-3 px-2 text-[#1D1D1F] leading-snug">
                      <div>{item.description || 'Artículo sin descripción'}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                        Impuesto: {item.taxPercent}%
                      </div>
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-[#1D1D1F] whitespace-nowrap">
                      {item.quantity} <span className="text-slate-400 font-sans text-[11px]">{item.unit}</span>
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-[#1D1D1F] whitespace-nowrap">
                      {formatCurrency(item.unitPrice, order.currency)}
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {item.discountPercent > 0 ? `${item.discountPercent}%` : '—'}
                    </td>
                    <td className="py-3 pl-2 text-right font-mono font-medium tabular-nums text-[#1D1D1F] whitespace-nowrap">
                      {formatCurrency(calculateLineSubtotal(item), order.currency)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="mt-8 flex flex-col sm:flex-row justify-between items-start gap-8 pt-4 border-t border-slate-200">
          <div className="flex-1 max-w-[380px] space-y-4">
            {order.notes && (
              <div>
                <p className="text-[11px] font-semibold text-slate-400 mb-1">Notas para el proveedor</p>
                <p className="text-[12px] text-slate-600 leading-relaxed whitespace-pre-line">
                  {order.notes}
                </p>
              </div>
            )}
            {order.terms && (
              <div>
                <p className="text-[11px] font-semibold text-slate-400 mb-1">Términos y condiciones</p>
                <p className="text-[11.5px] text-slate-500 leading-relaxed whitespace-pre-line">
                  {order.terms}
                </p>
              </div>
            )}
          </div>

          <div className="w-full sm:w-[260px] shrink-0 space-y-2 text-[12.5px] tabular-nums">
            <div className="flex items-center justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono text-[#1D1D1F]">
                {formatCurrency(totals.subtotal, order.currency)}
              </span>
            </div>
            {(totals.lineDiscounts > 0 || totals.globalDiscount > 0) && (
              <div className="flex items-center justify-between text-slate-600">
                <span>Descuentos</span>
                <span className="font-mono text-rose-700">
                  −{formatCurrency(totals.lineDiscounts + totals.globalDiscount, order.currency)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-slate-600">
              <span>Impuestos</span>
              <span className="font-mono text-[#1D1D1F]">
                {formatCurrency(totals.taxTotal, order.currency)}
              </span>
            </div>
            {totals.shipping > 0 && (
              <div className="flex items-center justify-between text-slate-600">
                <span>Envío / flete</span>
                <span className="font-mono text-[#1D1D1F]">
                  {formatCurrency(totals.shipping, order.currency)}
                </span>
              </div>
            )}
            <div className="pt-3 mt-2 border-t border-slate-300 flex items-baseline justify-between">
              <span className="text-[13px] font-semibold text-[#1D1D1F]">Total ({order.currency})</span>
              <span className="font-mono text-[19px] font-semibold text-[#1D1D1F]">
                {formatCurrency(totals.grandTotal, order.currency)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Signatures Footer */}
      <div className="pt-12 mt-12">
        <div className="grid grid-cols-2 gap-12">
          <div>
            <div className="border-t border-slate-300 pt-2">
              <p className="text-[12px] font-medium text-[#1D1D1F]">
                {order.authorizedBy || company.defaultAuthorizedBy || 'Autorizado por'}
              </p>
              <p className="text-[11px] text-slate-400">Firma de autorización · {company.name}</p>
            </div>
          </div>
          <div>
            <div className="border-t border-slate-300 pt-2">
              <p className="text-[12px] font-medium text-[#1D1D1F]">Aceptación del proveedor</p>
              <p className="text-[11px] text-slate-400">Nombre, firma y fecha de confirmación</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
