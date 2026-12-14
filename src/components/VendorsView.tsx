import { useMemo, useRef, useState } from 'react';
import { Building2, Check, Copy, FilePlus2, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import type { CompanyProfile, Vendor } from '../types';
import { parseOdooVendorsCSV, type OdooImportResult } from '../utils/csvImport';
import { generateId, PAYMENT_TERMS_OPTIONS } from '../utils/format';

interface VendorsViewProps {
  activeCompany: CompanyProfile;
  otherCompanies: CompanyProfile[];
  vendors: Vendor[];
  onSaveVendor: (vendor: Vendor) => void;
  onImportVendors: (vendors: Vendor[]) => void;
  onCopyVendorToCompany: (vendor: Vendor, targetCompanyId: string) => void;
  onDeleteVendor: (vendorId: string) => void;
  onCreateOrderForVendor: (vendor: Vendor) => void;
}

const EMPTY_FORM: Omit<Vendor, 'id' | 'companyId'> = {
  name: '',
  contactName: '',
  email: '',
  phone: '',
  taxId: '',
  address: '',
  defaultPaymentTerms: 'Net 30 días',
  notes: '',
};

export function VendorsView({
  activeCompany,
  otherCompanies,
  vendors,
  onSaveVendor,
  onImportVendors,
  onCopyVendorToCompany,
  onDeleteVendor,
  onCreateOrderForVendor,
}: VendorsViewProps) {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Vendor | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<Vendor, 'id' | 'companyId'>>(EMPTY_FORM);
  const [copyMenuVendorId, setCopyMenuVendorId] = useState<string | null>(null);

  // CSV Import state
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [importPreview, setImportPreview] = useState<{
    filename: string;
    result: OdooImportResult;
  } | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importMessage, setImportMessage] = useState<string | null>(null);

  const PAGE_SIZE = 50;
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = !q
      ? vendors
      : vendors.filter(
          (v) =>
            v.name.toLowerCase().includes(q) ||
            v.contactName.toLowerCase().includes(q) ||
            v.email.toLowerCase().includes(q) ||
            v.taxId.toLowerCase().includes(q)
        );
    return [...list].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
  }, [vendors, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const existingKeys = useMemo(() => {
    const names = new Set<string>();
    const taxes = new Set<string>();
    for (const v of vendors) {
      names.add(v.name.trim().toLowerCase());
      if (v.taxId.trim()) taxes.add(v.taxId.trim().toLowerCase());
    }
    return { names, taxes };
  }, [vendors]);

  const importSelection = useMemo(() => {
    if (!importPreview) return { toImport: [] as Vendor[], duplicateCount: 0 };
    const seenNames = new Set(existingKeys.names);
    const seenTaxes = new Set(existingKeys.taxes);
    const toImport: Vendor[] = [];
    let duplicateCount = 0;

    for (const v of importPreview.result.vendors) {
      const nameKey = v.name.trim().toLowerCase();
      const taxKey = v.taxId.trim().toLowerCase();
      const isDup = seenNames.has(nameKey) || (taxKey.length > 0 && seenTaxes.has(taxKey));

      if (isDup) {
        duplicateCount += 1;
        if (skipDuplicates) continue;
      }

      seenNames.add(nameKey);
      if (taxKey) seenTaxes.add(taxKey);
      toImport.push(v);
    }

    return { toImport, duplicateCount };
  }, [importPreview, existingKeys, skipDuplicates]);

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setIsModalOpen(true);
  };

  const openEdit = (vendor: Vendor) => {
    setEditing(vendor);
    setForm({
      name: vendor.name,
      contactName: vendor.contactName,
      email: vendor.email,
      phone: vendor.phone,
      taxId: vendor.taxId,
      address: vendor.address,
      defaultPaymentTerms: vendor.defaultPaymentTerms,
      notes: vendor.notes || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSaveVendor({
      id: editing ? editing.id : generateId(),
      companyId: editing ? editing.companyId : activeCompany.id,
      ...form,
      name: form.name.trim(),
    });
    setIsModalOpen(false);
  };

  const handleCSVSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const result = parseOdooVendorsCSV(content, activeCompany.id);
      if (result.vendors.length === 0) {
        setImportMessage(
          'No se detectaron contactos válidos. Asegúrate de exportar desde Odoo en formato CSV con columna Nombre.'
        );
        window.setTimeout(() => setImportMessage(null), 4000);
        return;
      }
      setSkipDuplicates(true);
      setImportPreview({ filename: file.name, result });
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const confirmImport = () => {
    if (!importPreview || importSelection.toImport.length === 0) return;
    const count = importSelection.toImport.length;
    onImportVendors(importSelection.toImport);
    setImportPreview(null);
    setImportMessage(`Se importaron ${count} ${count === 1 ? 'proveedor' : 'proveedores'}.`);
    window.setTimeout(() => setImportMessage(null), 3500);
  };

  const inputClass =
    'w-full px-3 py-2 text-[13px] bg-white border border-slate-200 rounded-md text-[#1D1D1F] placeholder:text-slate-400 hover:border-slate-300';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-6 lg:px-8 py-6">
      <div className="max-w-[1100px] mx-auto space-y-5 pb-10">
        {importMessage && (
          <div className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-[13px] rounded-lg">
            <Check className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>{importMessage}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar proveedor, contacto o ID fiscal..."
              className="w-full pl-9 pr-3 py-2 text-[13px] bg-white border border-slate-200 rounded-md text-[#1D1D1F] placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleCSVSelected}
            />
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[13px] font-medium text-[#1D1D1F] bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="h-4 w-4 text-slate-500" />
              Importar CSV
            </button>
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-white bg-[#0071E3] rounded-md hover:bg-[#0062C4] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Agregar proveedor
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-lg">
          {filtered.length === 0 ? (
            <div className="py-16 text-center px-6">
              <Building2 className="h-8 w-8 text-slate-300 mx-auto" strokeWidth={1.5} />
              <h3 className="mt-3 text-[14px] font-semibold text-[#1D1D1F]">
                {vendors.length === 0 ? `Sin proveedores en ${activeCompany.name}` : 'No se encontraron proveedores'}
              </h3>
              <p className="mt-1 text-[13px] text-slate-500">
                Agrega proveedores manualmente o importa tu archivo CSV exportado desde Odoo.
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100">
                {paginated.map((vendor) => (
                  <div
                    key={vendor.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <h3 className="text-[14px] font-semibold text-[#1D1D1F]">{vendor.name}</h3>
                      {vendor.taxId && (
                        <span className="text-[11.5px] text-slate-400 tabular-nums">
                          {vendor.taxId}
                        </span>
                      )}
                    </div>
                    <p className="text-[12.5px] text-slate-500 mt-0.5">
                      {[vendor.contactName, vendor.email, vendor.phone].filter(Boolean).join(' · ') ||
                        'Sin datos de contacto'}
                    </p>
                    <p className="text-[12px] text-slate-400 mt-0.5">
                      {[vendor.address, vendor.defaultPaymentTerms].filter(Boolean).join(' · ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onCreateOrderForVendor(vendor)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#0071E3] bg-[#0071E3]/[0.08] rounded-md hover:bg-[#0071E3]/[0.14] transition-colors whitespace-nowrap"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Nueva orden
                    </button>
                    {otherCompanies.length > 0 && (
                      <div className="relative">
                        <button
                          type="button"
                          aria-label={`Copiar ${vendor.name} a otra empresa`}
                          title="Copiar a otra empresa"
                          onClick={() =>
                            setCopyMenuVendorId(copyMenuVendorId === vendor.id ? null : vendor.id)
                          }
                          className="p-1.5 text-slate-400 hover:text-[#0071E3] hover:bg-[#0071E3]/[0.08] rounded-md transition-colors"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        {copyMenuVendorId === vendor.id && (
                          <>
                            <div
                              className="fixed inset-0 z-20"
                              onClick={() => setCopyMenuVendorId(null)}
                            />
                            <div className="absolute right-0 top-9 z-30 w-56 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-left text-[12px]">
                              <p className="px-3 py-1.5 text-[11px] font-medium text-slate-400 border-b border-slate-100">
                                Copiar proveedor a…
                              </p>
                              {otherCompanies.map((target) => (
                                <button
                                  key={target.id}
                                  type="button"
                                  onClick={() => {
                                    onCopyVendorToCompany(vendor, target.id);
                                    setCopyMenuVendorId(null);
                                    setImportMessage(`Proveedor copiado a ${target.name}.`);
                                    window.setTimeout(() => setImportMessage(null), 2800);
                                  }}
                                  className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 truncate"
                                >
                                  {target.name}
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      aria-label={`Editar ${vendor.name}`}
                      onClick={() => openEdit(vendor)}
                      className="p-1.5 text-slate-400 hover:text-[#1D1D1F] hover:bg-slate-200/60 rounded-md transition-colors"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Eliminar ${vendor.name}`}
                      onClick={() => onDeleteVendor(vendor.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                ))}
              </div>

              {/* Pagination Footer */}
              <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3 text-[12px] text-slate-500 rounded-b-lg tabular-nums">
                <span>
                  Mostrando{' '}
                  <strong className="text-[#1D1D1F]">
                    {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)}
                  </strong>{' '}
                  de <strong className="text-[#1D1D1F]">{filtered.length}</strong>{' '}
                  {filtered.length === 1 ? 'proveedor' : 'proveedores'}
                </span>
                {totalPages > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 text-[12px] font-medium text-[#1D1D1F] bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Anterior
                    </button>
                    <span>
                      Página {safePage} de {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="px-2.5 py-1 text-[12px] font-medium text-[#1D1D1F] bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Siguiente
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Add/Edit Vendor Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 backdrop-blur-[2px] p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-[15px] font-semibold text-[#1D1D1F]">
                {editing ? 'Editar proveedor' : 'Nuevo proveedor'}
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
              <div>
                <label className="block text-[11.5px] font-medium text-slate-500 mb-1">
                  Nombre o razón social *
                </label>
                <input
                  required
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11.5px] font-medium text-slate-500 mb-1">
                    Persona de contacto
                  </label>
                  <input
                    type="text"
                    value={form.contactName}
                    onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium text-slate-500 mb-1">
                    ID Fiscal / RFC / NIT
                  </label>
                  <input
                    type="text"
                    value={form.taxId}
                    onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium text-slate-500 mb-1">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium text-slate-500 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-slate-500 mb-1">
                  Dirección fiscal o comercial
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-slate-500 mb-1">
                  Términos de pago habituales
                </label>
                <select
                  value={form.defaultPaymentTerms}
                  onChange={(e) => setForm({ ...form, defaultPaymentTerms: e.target.value })}
                  className={inputClass}
                >
                  {PAYMENT_TERMS_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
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
                  Guardar proveedor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Preview Modal */}
      {importPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 backdrop-blur-[2px] p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-[15px] font-semibold text-[#1D1D1F]">
                  Importar contactos desde CSV
                </h3>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  {importPreview.filename} · {importPreview.result.vendors.length} detectados
                  {importPreview.result.detectedColumns.length > 0
                    ? ` · Columnas: ${importPreview.result.detectedColumns.join(', ')}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                aria-label="Cerrar importación"
                className="p-1 text-slate-400 hover:text-[#1D1D1F] rounded"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-5 py-3 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
              <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="rounded border-slate-300 text-[#0071E3] focus:ring-[#0071E3]"
                />
                Omitir duplicados ({importPreview.result.vendors.length > 0 ? importSelection.duplicateCount : 0} encontrados)
              </label>
              <span className="text-slate-500 tabular-nums">
                Listos para importar: <strong className="text-[#1D1D1F]">{importSelection.toImport.length}</strong>
              </span>
            </div>

            <div className="flex-1 overflow-auto">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead className="bg-white sticky top-0 border-b border-slate-200 text-slate-500 font-medium">
                  <tr>
                    <th className="py-2 pl-5 pr-3">Nombre</th>
                    <th className="py-2 px-3">ID Fiscal</th>
                    <th className="py-2 px-3">Correo</th>
                    <th className="py-2 pl-3 pr-5">Teléfono</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {importPreview.result.vendors.slice(0, 12).map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/60">
                      <td className="py-2 pl-5 pr-3 font-medium text-[#1D1D1F] truncate max-w-[200px]">
                        {v.name}
                      </td>
                      <td className="py-2 px-3 text-slate-500 whitespace-nowrap tabular-nums">
                        {v.taxId || '—'}
                      </td>
                      <td className="py-2 px-3 text-slate-600 truncate max-w-[180px]">
                        {v.email || '—'}
                      </td>
                      <td className="py-2 pl-3 pr-5 text-slate-600 whitespace-nowrap">
                        {v.phone || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {importPreview.result.vendors.length > 12 && (
                <p className="px-5 py-2.5 text-[11.5px] text-slate-400 border-t border-slate-100">
                  Mostrando los primeros 12 de {importPreview.result.vendors.length} registros.
                </p>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="px-3.5 py-2 text-[13px] font-medium text-slate-600 hover:bg-slate-100 rounded-md"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={importSelection.toImport.length === 0}
                onClick={confirmImport}
                className="px-4 py-2 text-[13px] font-medium text-white bg-[#0071E3] hover:bg-[#0062C4] disabled:opacity-40 disabled:cursor-not-allowed rounded-md"
              >
                Importar {importSelection.toImport.length}{' '}
                {importSelection.toImport.length === 1 ? 'proveedor' : 'proveedores'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
