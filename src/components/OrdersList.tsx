import { useMemo, useState } from 'react';
import { Copy, Download, FilePlus2, MoreHorizontal, Printer, Search, Trash2 } from 'lucide-react';
import type { CompanyProfile, POStatus, PurchaseOrder } from '../types';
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
  company: CompanyProfile;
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
  company,
  onCreateNew,
  onOpenOrder,
  onDuplicateOrder,
  onDeleteOrder,
  onChangeStatus,
}: OrdersListProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<POStatus | 'todas'>('todas');
  const [openMenu, setOpenMenu] = useState<{ id: string; top: number; left: number } | null>(null);

  const metrics = useMemo(() => {
    let draftCount = 0;
    let pendingCount = 0;

    for (const po of orders) {
      if (po.status === 'borrador') draftCount += 1;
      if (po.status === 'enviada') pendingCount += 1;
    }

    return {
      totalCount: orders.length,
      draftCount,
      pendingCount,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...orders]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .filter((po) => {
        if (statusFilter !== 'todas' && po.status !== statusFilter) return false;
        if (!q) return true;
        return (
          po.poNumber.toLowerCase().includes(q) ||
          po.vendorName.toLowerCase().includes(q) ||
          po.reference.toLowerCase().includes(q)
        );
      });
  }, [orders, query, statusFilter]);

  return (
    <div className="flex-1 overflow-y-auto px-6 lg:px-8 py-6">
      <div className="max-w-[1200px] mx-auto space-y-6">
        {/* Clean flat 3-column KPI strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 border border-slate-200/90 rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80">
          <div className="px-5 py-4">
            <p className="text-[12px] text-slate-500">Órdenes registradas</p>
            <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#1D1D1F] tabular-nums">
              {metrics.totalCount}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[12px] text-slate-500">Enviadas por confirmar</p>
            <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#1D1D1F] tabular-nums">
              {metrics.pendingCount}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[12px] text-slate-500">Borradores en edición</p>
            <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#1D1D1F] tabular-nums">
              {metrics.draftCount}
            </p>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar folio, proveedor o referencia..."
              className="w-full pl-9 pr-3 py-2 text-[13px] bg-white border border-slate-200 rounded-md text-[#1D1D1F] placeholder:text-slate-400 transition-colors hover:border-slate-300"
            />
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
                {orders.length === 0 ? `Aún no hay órdenes en ${company.name}` : 'Sin resultados para este filtro'}
              </h3>
              <p className="mt-1 text-[13px] text-slate-500 max-w-sm mx-auto">
                {orders.length === 0
                  ? 'Crea tu primera orden de compra o cárgala desde una cotización.'
                  : 'Prueba ajustando el texto de búsqueda o el estado seleccionado.'}
              </p>
              <button
                type="button"
                onClick={
                  orders.length === 0
                    ? onCreateNew
                    : () => {
                        setQuery('');
                        setStatusFilter('todas');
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
                    const isMenuOpen = openMenu?.id === po.id;
                    return (
                      <tr
                        key={po.id}
                        className="group hover:bg-slate-50/80 transition-colors cursor-pointer"
                        onClick={() => onOpenOrder(po.id)}
                      >
                        <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                          <span className="text-[12.5px] font-semibold text-[#0071E3] tabular-nums">
                            {po.poNumber}
                          </span>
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
                        <td className="py-3 px-3 text-right font-semibold text-[#1D1D1F] tabular-nums whitespace-nowrap text-[12.5px]">
                          {formatCurrency(totals.grandTotal, po.currency)}
                        </td>
                        <td
                          className="py-3 pl-2 pr-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            aria-label="Más acciones"
                            onClick={(e) => {
                              if (isMenuOpen) {
                                setOpenMenu(null);
                                return;
                              }
                              const rect = e.currentTarget.getBoundingClientRect();
                              const menuWidth = 176;
                              const menuHeight = 128;
                              const openUp = window.innerHeight - rect.bottom < menuHeight + 12;
                              setOpenMenu({
                                id: po.id,
                                top: openUp ? rect.top - menuHeight - 4 : rect.bottom + 4,
                                left: Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth)),
                              });
                            }}
                            className="p-1.5 rounded-md text-slate-400 hover:text-[#1D1D1F] hover:bg-slate-200/60 transition-colors"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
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

      {/* Fixed Action Menu Portal-style Overlay (never clipped by table overflow) */}
      {openMenu && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpenMenu(null)}
          />
          <div
            style={{ top: openMenu.top, left: openMenu.left }}
            className="fixed z-50 w-44 bg-white border border-slate-200 rounded-lg shadow-xl py-1 text-left text-[12.5px]"
          >
            <button
              type="button"
              onClick={() => {
                const id = openMenu.id;
                setOpenMenu(null);
                onOpenOrder(id, true);
              }}
              className="w-full px-3 py-1.5 flex items-center gap-2 text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5 text-slate-400" />
              Vista previa / PDF
            </button>
            <button
              type="button"
              onClick={() => {
                const id = openMenu.id;
                setOpenMenu(null);
                onDuplicateOrder(id);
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
                const id = openMenu.id;
                setOpenMenu(null);
                onDeleteOrder(id);
              }}
              className="w-full px-3 py-1.5 flex items-center gap-2 text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Eliminar
            </button>
          </div>
        </>
      )}
    </div>
  );
}
