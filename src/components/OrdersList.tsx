import { useMemo, useState } from 'react';
import { Copy, Download, FilePlus2, MoreHorizontal, Printer, Search, Trash2 } from 'lucide-react';
import type { CompanyProfile, CurrencyCode, POStatus, PurchaseOrder } from '../types';
import {
  calculatePOTotals,
  exportAllOrdersCSV,
  formatCurrency,
  formatDate,
  STATUS_COLORS,
  STATUS_LABELS,
} from '../utils/format';

interface OrdersListProps {
  orders: PurchaseOrder[];
  companies: CompanyProfile[];
  defaultCurrency: CurrencyCode;
  onCreateNew: () => void;
  onOpenOrder: (orderId: string, openPreview?: boolean) => void;
  onDuplicateOrder: (orderId: string) => void;
  onDeleteOrder: (orderId: string) => void;
  onChangeStatus: (orderId: string, status: POStatus) => void;
}

const FILTER_OPTIONS: { value: POStatus | 'todas'; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'borrador', label: 'Borradores' },
  { value: 'enviada', label: 'Enviadas' },
  { value: 'aprobada', label: 'Aprobadas' },
  { value: 'recibida', label: 'Recibidas' },
  { value: 'cancelada', label: 'Canceladas' },
];

export function OrdersList({
  orders,
  companies,
  defaultCurrency,
  onCreateNew,
  onOpenOrder,
  onDuplicateOrder,
  onDeleteOrder,
  onChangeStatus,
}: OrdersListProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<POStatus | 'todas'>('todas');
  const [companyFilter, setCompanyFilter] = useState<string>('todas');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const companyMap = useMemo(() => {
    const map = new Map<string, CompanyProfile>();
    for (const c of companies) map.set(c.id, c);
    return map;
  }, [companies]);

  const scopedOrders = useMemo(() => {
    if (companyFilter === 'todas') return orders;
    return orders.filter((po) => po.companyId === companyFilter);
  }, [orders, companyFilter]);

  const metrics = useMemo(() => {
    const totalsByCurrency: Partial<Record<CurrencyCode, number>> = {};
    let draftCount = 0;
    let pendingCount = 0;

    for (const po of scopedOrders) {
      const t = calculatePOTotals(po);
      if (po.status !== 'cancelada') {
        totalsByCurrency[po.currency] = (totalsByCurrency[po.currency] || 0) + t.grandTotal;
      }
      if (po.status === 'borrador') draftCount += 1;
      if (po.status === 'enviada') pendingCount += 1;
    }

    const currencyEntries = Object.entries(totalsByCurrency) as [CurrencyCode, number][];

    return {
      totalCount: scopedOrders.length,
      currencyEntries,
      draftCount,
      pendingCount,
    };
  }, [scopedOrders]);

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...scopedOrders]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .filter((po) => {
        if (statusFilter !== 'todas' && po.status !== statusFilter) return false;
        if (!q) return true;
        const companyName = (companyMap.get(po.companyId)?.name || '').toLowerCase();
        return (
          po.poNumber.toLowerCase().includes(q) ||
          po.vendorName.toLowerCase().includes(q) ||
          po.reference.toLowerCase().includes(q) ||
          companyName.includes(q)
        );
      });
  }, [scopedOrders, query, statusFilter, companyMap]);

  return (
    <div className="flex-1 overflow-y-auto px-6 lg:px-8 py-6">
      <div className="max-w-[1200px] mx-auto space-y-6">
        {/* Clean flat KPI strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200/90 rounded-lg bg-white divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80">
          <div className="px-5 py-4">
            <p className="text-[12px] text-slate-500">Órdenes registradas</p>
            <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#1D1D1F] font-mono tabular-nums">
              {metrics.totalCount}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[12px] text-slate-500">Monto activo acumulado</p>
            {metrics.currencyEntries.length === 0 ? (
              <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#1D1D1F] font-mono tabular-nums">
                {formatCurrency(0, defaultCurrency)}
              </p>
            ) : metrics.currencyEntries.length === 1 ? (
              <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#1D1D1F] font-mono tabular-nums">
                {formatCurrency(metrics.currencyEntries[0][1], metrics.currencyEntries[0][0])}
              </p>
            ) : (
              <div className="mt-1 space-y-0.5">
                {metrics.currencyEntries.slice(0, 3).map(([curr, amt]) => (
                  <p
                    key={curr}
                    className="text-[15px] font-semibold tracking-[-0.01em] text-[#1D1D1F] font-mono tabular-nums leading-snug"
                  >
                    {formatCurrency(amt, curr)} <span className="text-[11px] font-sans font-normal text-slate-400">{curr}</span>
                  </p>
                ))}
              </div>
            )}
          </div>
          <div className="px-5 py-4">
            <p className="text-[12px] text-slate-500">Enviadas por confirmar</p>
            <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#1D1D1F] font-mono tabular-nums">
              {metrics.pendingCount}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[12px] text-slate-500">Borradores en edición</p>
            <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#1D1D1F] font-mono tabular-nums">
              {metrics.draftCount}
            </p>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar folio, empresa o proveedor..."
                className="w-full pl-9 pr-3 py-2 text-[13px] bg-white border border-slate-200 rounded-md text-[#1D1D1F] placeholder:text-slate-400 transition-colors hover:border-slate-300"
              />
            </div>

            {companies.length > 1 && (
              <select
                aria-label="Filtrar por empresa"
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                className="px-3 py-2 text-[12.5px] font-medium bg-white border border-slate-200 rounded-md text-[#1D1D1F] hover:border-slate-300 transition-colors"
              >
                <option value="todas">Todas las empresas</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.poPrefix})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 xl:pb-0">
            <div className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-md shrink-0">
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatusFilter(opt.value)}
                  className={`px-2.5 py-1.5 text-[12px] font-medium rounded-[5px] transition-all whitespace-nowrap shrink-0 ${
                    statusFilter === opt.value
                      ? 'bg-white text-[#1D1D1F] shadow-sm'
                      : 'text-slate-600 hover:text-[#1D1D1F]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {orders.length > 0 && (
              <button
                type="button"
                onClick={() => exportAllOrdersCSV(filteredOrders)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                Exportar CSV
              </button>
            )}
          </div>
        </div>

        {/* Orders Table */}
        <div className="bg-white border border-slate-200/90 rounded-lg overflow-visible">
          {filteredOrders.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <FilePlus2 className="h-8 w-8 text-slate-300 mx-auto" strokeWidth={1.5} />
              <h3 className="mt-3 text-[14px] font-semibold text-[#1D1D1F]">
                {orders.length === 0 ? 'Aún no hay órdenes de compra' : 'Sin resultados para este filtro'}
              </h3>
              <p className="mt-1 text-[13px] text-slate-500 max-w-sm mx-auto">
                {orders.length === 0
                  ? 'Crea tu primera orden de compra eligiendo la empresa emisora.'
                  : 'Prueba ajustando el texto de búsqueda, la empresa o el estado seleccionado.'}
              </p>
              <button
                type="button"
                onClick={
                  orders.length === 0
                    ? onCreateNew
                    : () => {
                        setQuery('');
                        setStatusFilter('todas');
                        setCompanyFilter('todas');
                      }
                }
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white bg-[#0071E3] rounded-md hover:bg-[#0062C4] transition-colors"
              >
                {orders.length === 0 ? 'Crear primera orden' : 'Limpiar filtros'}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11.5px] font-medium text-slate-500 bg-slate-50/70">
                    <th className="py-2.5 pl-5 pr-3">Folio</th>
                    <th className="py-2.5 px-3 hidden lg:table-cell">Empresa</th>
                    <th className="py-2.5 px-3">Proveedor</th>
                    <th className="py-2.5 px-3 hidden sm:table-cell">Emisión</th>
                    <th className="py-2.5 px-3 hidden md:table-cell">Entrega</th>
                    <th className="py-2.5 px-3">Estado</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 pl-2 pr-4 text-right w-14">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {filteredOrders.map((po) => {
                    const totals = calculatePOTotals(po);
                    const isMenuOpen = openMenuId === po.id;
                    const issuingCompany = companyMap.get(po.companyId) || companies[0];
                    return (
                      <tr
                        key={po.id}
                        className="group hover:bg-slate-50/80 transition-colors cursor-pointer"
                        onClick={() => onOpenOrder(po.id)}
                      >
                        <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                          <span className="font-mono text-[12.5px] font-medium text-[#0071E3] tabular-nums">
                            {po.poNumber}
                          </span>
                          <div className="text-[11px] text-slate-400 lg:hidden truncate max-w-[140px]">
                            {issuingCompany?.name || 'Empresa'}
                          </div>
                        </td>
                        <td className="py-3 px-3 hidden lg:table-cell text-[12.5px] text-slate-600 max-w-[200px] truncate">
                          {issuingCompany?.name || '—'}
                        </td>
                        <td className="py-3 px-3 min-w-[180px]">
                          <div className="font-medium text-[#1D1D1F] truncate max-w-[260px]">
                            {po.vendorName || 'Sin proveedor asignado'}
                          </div>
                          {po.reference && (
                            <div className="text-[11.5px] text-slate-400 truncate max-w-[260px]">
                              {po.reference}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-600 tabular-nums whitespace-nowrap hidden sm:table-cell text-[12.5px]">
                          {formatDate(po.issueDate)}
                        </td>
                        <td className="py-3 px-3 text-slate-600 tabular-nums whitespace-nowrap hidden md:table-cell text-[12.5px]">
                          {formatDate(po.deliveryDate)}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <select
                            aria-label={`Estado de ${po.poNumber}`}
                            value={po.status}
                            onChange={(e) => onChangeStatus(po.id, e.target.value as POStatus)}
                            className={`bg-transparent border-0 text-[12.5px] font-medium cursor-pointer py-0.5 pr-1 focus:outline-none ${STATUS_COLORS[po.status]}`}
                          >
                            {Object.entries(STATUS_LABELS).map(([key, label]) => (
                              <option key={key} value={key} className="text-[#1D1D1F]">
                                {label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-medium text-[#1D1D1F] tabular-nums whitespace-nowrap text-[12.5px]">
                          {formatCurrency(totals.grandTotal, po.currency)}
                        </td>
                        <td
                          className="py-3 pl-2 pr-4 text-right relative"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            aria-label="Más acciones"
                            onClick={() => setOpenMenuId(isMenuOpen ? null : po.id)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-[#1D1D1F] hover:bg-slate-200/60 transition-colors"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>

                          {isMenuOpen && (
                            <>
                              <div
                                className="fixed inset-0 z-20"
                                onClick={() => setOpenMenuId(null)}
                              />
                              <div className="absolute right-4 top-10 z-30 w-44 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-left text-[12.5px]">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onOpenOrder(po.id, true);
                                  }}
                                  className="w-full px-3 py-1.5 flex items-center gap-2 text-slate-700 hover:bg-slate-50"
                                >
                                  <Printer className="h-3.5 w-3.5 text-slate-400" />
                                  Vista previa / PDF
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onDuplicateOrder(po.id);
                                  }}
                                  className="w-full px-3 py-1.5 flex items-center gap-2 text-slate-700 hover:bg-slate-50"
                                >
                                  <Copy className="h-3.5 w-3.5 text-slate-400" />
                                  Duplicar orden
                                </button>
                                <div className="my-1 border-t border-slate-100" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onDeleteOrder(po.id);
                                  }}
                                  className="w-full px-3 py-1.5 flex items-center gap-2 text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Eliminar
                                </button>
                              </div>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
