import { useMemo, useState } from 'react';
import { Package, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { CatalogItem, CurrencyCode } from '../types';
import { formatCurrency, generateId, UNIT_OPTIONS } from '../utils/format';

interface CatalogViewProps {
  catalog: CatalogItem[];
  defaultCurrency: CurrencyCode;
  defaultTaxPercent: number;
  onSaveItem: (item: CatalogItem) => void;
  onDeleteItem: (itemId: string) => void;
}

export function CatalogView({
  catalog,
  defaultCurrency,
  defaultTaxPercent,
  onSaveItem,
  onDeleteItem,
}: CatalogViewProps) {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<CatalogItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<CatalogItem, 'id'>>({
    sku: '',
    description: '',
    unit: 'pza',
    unitPrice: 0,
    taxPercent: defaultTaxPercent,
    category: 'General',
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (item) =>
        item.sku.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [catalog, query]);

  const openNew = () => {
    setEditing(null);
    setForm({
      sku: '',
      description: '',
      unit: 'pza',
      unitPrice: 0,
      taxPercent: defaultTaxPercent,
      category: 'General',
    });
    setIsModalOpen(true);
  };

  const openEdit = (item: CatalogItem) => {
    setEditing(item);
    setForm({
      sku: item.sku,
      description: item.description,
      unit: item.unit,
      unitPrice: item.unitPrice,
      taxPercent: item.taxPercent,
      category: item.category,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description.trim()) return;
    onSaveItem({
      id: editing ? editing.id : generateId(),
      ...form,
      sku: form.sku.trim(),
      description: form.description.trim(),
    });
    setIsModalOpen(false);
  };

  const inputClass =
    'w-full px-3 py-2 text-[13px] bg-white border border-slate-200 rounded-md text-[#1D1D1F] placeholder:text-slate-400 hover:border-slate-300';

  return (
    <div className="flex-1 overflow-y-auto px-6 lg:px-8 py-6">
      <div className="max-w-[1100px] mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar SKU, descripción o categoría..."
              className="w-full pl-9 pr-3 py-2 text-[13px] bg-white border border-slate-200 rounded-md text-[#1D1D1F] placeholder:text-slate-400"
            />
          </div>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-white bg-[#0071E3] rounded-md hover:bg-[#0062C4] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Agregar artículo
          </button>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-lg overflow-hidden">
          {filtered.length === 0 ? (
            <div className="py-16 text-center px-6">
              <Package className="h-8 w-8 text-slate-300 mx-auto" strokeWidth={1.5} />
              <h3 className="mt-3 text-[14px] font-semibold text-[#1D1D1F]">
                {catalog.length === 0 ? 'Tu catálogo está vacío' : 'Sin artículos que coincidan'}
              </h3>
              <p className="mt-1 text-[13px] text-slate-500">
                Registra productos o servicios recurrentes para insertarlos rápidamente en cualquier orden.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11.5px] font-medium text-slate-500 bg-slate-50/70">
                    <th className="py-2.5 pl-5 pr-3">SKU</th>
                    <th className="py-2.5 px-3">Descripción</th>
                    <th className="py-2.5 px-3 hidden sm:table-cell">Categoría</th>
                    <th className="py-2.5 px-3">Unidad</th>
                    <th className="py-2.5 px-3 text-right">Precio ref.</th>
                    <th className="py-2.5 px-3 text-right hidden md:table-cell">IVA</th>
                    <th className="py-2.5 pl-2 pr-4 text-right w-20">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 pl-5 pr-3 font-mono text-[12px] text-slate-500 whitespace-nowrap">
                        {item.sku || '—'}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#1D1D1F]">{item.description}</td>
                      <td className="py-3 px-3 text-slate-500 hidden sm:table-cell text-[12.5px]">
                        {item.category || '—'}
                      </td>
                      <td className="py-3 px-3 text-slate-600 text-[12.5px]">{item.unit}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#1D1D1F] whitespace-nowrap">
                        {formatCurrency(item.unitPrice, defaultCurrency)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 hidden md:table-cell whitespace-nowrap">
                        {item.taxPercent}%
                      </td>
                      <td className="py-3 pl-2 pr-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          aria-label={`Editar ${item.description}`}
                          onClick={() => openEdit(item)}
                          className="p-1.5 text-slate-400 hover:text-[#1D1D1F] hover:bg-slate-200/60 rounded-md transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Eliminar ${item.description}`}
                          onClick={() => onDeleteItem(item.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors ml-0.5"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 backdrop-blur-[2px] p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-[15px] font-semibold text-[#1D1D1F]">
                {editing ? 'Editar artículo' : 'Nuevo artículo'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-[#1D1D1F] rounded"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11.5px] font-medium text-slate-500 mb-1">SKU</label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="Ej. HW-001"
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium text-slate-500 mb-1">
                    Categoría
                  </label>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-slate-500 mb-1">
                  Descripción *
                </label>
                <input
                  required
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11.5px] font-medium text-slate-500 mb-1">
                    Unidad
                  </label>
                  <select
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className={inputClass}
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium text-slate-500 mb-1">
                    Precio ({defaultCurrency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.unitPrice}
                    onChange={(e) =>
                      setForm({ ...form, unitPrice: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className={`${inputClass} font-mono text-right tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium text-slate-500 mb-1">
                    IVA %
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={form.taxPercent}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        taxPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                      })
                    }
                    className={`${inputClass} font-mono text-right tabular-nums`}
                  />
                </div>
              </div>
              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-2 text-[13px] font-medium text-slate-600 hover:bg-slate-100 rounded-md"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-[13px] font-medium text-white bg-[#0071E3] hover:bg-[#0062C4] rounded-md"
                >
                  Guardar artículo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
