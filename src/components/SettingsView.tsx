import { useRef, useState } from 'react';
import { Check, Download, ImagePlus, Laptop, Plus, Trash2, Upload } from 'lucide-react';
import type { AppBackup, CompanyProfile, CurrencyCode } from '../types';
import { CURRENCY_OPTIONS, formatPONumber, generateId, PAYMENT_TERMS_OPTIONS } from '../utils/format';

interface SettingsViewProps {
  companies: CompanyProfile[];
  onSaveCompany: (updated: CompanyProfile) => void;
  onAddCompany: (newCompany: CompanyProfile) => void;
  onDeleteCompany: (companyId: string) => void;
  onExportBackup: () => void;
  onImportBackup: (backup: AppBackup) => void;
}

export function SettingsView({
  companies,
  onSaveCompany,
  onAddCompany,
  onDeleteCompany,
  onExportBackup,
  onImportBackup,
}: SettingsViewProps) {
  const [selectedId, setSelectedId] = useState<string>(() => companies[0]?.id || '');
  const logoInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [sequenceDraft, setSequenceDraft] = useState<string | null>(null);

  const company = companies.find((c) => c.id === selectedId) || companies[0];

  const update = <K extends keyof CompanyProfile>(key: K, value: CompanyProfile[K]) => {
    if (!company) return;
    onSaveCompany({ ...company, [key]: value });
  };

  const handleAddCompany = () => {
    const idx = companies.length + 1;
    const newCompany: CompanyProfile = {
      id: generateId(),
      name: `Nueva Empresa ${idx}`,
      taxId: '',
      email: '',
      phone: '',
      website: '',
      address: '',
      shippingAddress: '',
      poPrefix: 'OC',
      nextSequence: 1,
      defaultCurrency: 'CRC',
      defaultTaxPercent: 13,
      defaultPaymentTerms: 'Net 30 días',
      defaultNotes: 'Favor de incluir el número de orden de compra en la factura.',
      defaultAuthorizedBy: 'Dirección de Compras',
    };
    onAddCompany(newCompany);
    setSelectedId(newCompany.id);
    setStatusMessage('Empresa agregada.');
    window.setTimeout(() => setStatusMessage(null), 2200);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 180_000) {
      setStatusMessage('Para sincronizar con la nube, el logotipo debe pesar menos de 180 KB.');
      window.setTimeout(() => setStatusMessage(null), 3500);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        update('logoDataUrl', reader.result);
        setStatusMessage('Logotipo actualizado.');
        window.setTimeout(() => setStatusMessage(null), 2500);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleBackupImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppBackup & {
          company?: Omit<CompanyProfile, 'id'>;
        };
        const companiesList = Array.isArray(parsed.companies)
          ? parsed.companies
          : parsed.company
          ? [{ ...parsed.company, id: 'comp-1' }]
          : null;

        if (!parsed || !Array.isArray(parsed.orders) || !companiesList) {
          setStatusMessage('El archivo no tiene un formato de respaldo válido.');
          return;
        }
        onImportBackup({ ...parsed, companies: companiesList });
        setSelectedId(companiesList[0]?.id || '');
        setStatusMessage('Respaldo restaurado correctamente.');
        window.setTimeout(() => setStatusMessage(null), 3000);
      } catch {
        setStatusMessage('No se pudo leer el archivo JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const inputClass =
    'w-full px-3 py-2 text-[13px] bg-white border border-slate-200 rounded-md text-[#1D1D1F] placeholder:text-slate-400 hover:border-slate-300';
  const labelClass = 'block text-[11.5px] font-medium text-slate-500 mb-1';

  return (
    <div className="flex-1 overflow-y-auto px-6 lg:px-8 py-6">
      <div className="max-w-[780px] mx-auto space-y-8 pb-16">
        {statusMessage && (
          <div className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-[13px] rounded-lg">
            <Check className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Company Switcher */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[#1D1D1F]">Empresas emisoras</h2>
              <p className="text-[12.5px] text-slate-500 mt-0.5">
                Cada empresa tiene sus propios datos fiscales, logotipo y consecutivo independiente.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddCompany}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-[#0071E3] bg-[#0071E3]/[0.08] rounded-md hover:bg-[#0071E3]/[0.14] transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Agregar empresa
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {companies.map((c) => {
              const active = company?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(c.id);
                    setSequenceDraft(null);
                  }}
                  className={`px-3.5 py-2 text-[13px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white border-[#0071E3] text-[#1D1D1F] shadow-sm'
                      : 'bg-slate-100/80 border-slate-200 text-slate-600 hover:bg-white hover:text-[#1D1D1F]'
                  }`}
                >
                  {c.name}{' '}
                  <span className="text-[11.5px] text-slate-400 ml-1">({c.poPrefix})</span>
                </button>
              );
            })}
          </div>
        </section>

        {company && (
          <>
            {/* Company Identity */}
            <section className="bg-white border border-slate-200/90 rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {company.logoDataUrl ? (
                    <img
                      src={company.logoDataUrl}
                      alt={company.name}
                      className="h-14 w-14 object-contain rounded-lg border border-slate-200 bg-white"
                    />
                  ) : (
                    <div className="h-14 w-14 rounded-lg bg-[#1D1D1F] text-white flex items-center justify-center text-xl font-semibold">
                      {(company.name || 'E').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/svg+xml,image/webp"
                      className="hidden"
                      onChange={handleLogoUpload}
                    />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-[#1D1D1F] bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                    >
                      <ImagePlus className="h-3.5 w-3.5 text-slate-500" />
                      Subir logotipo
                    </button>
                    {company.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => update('logoDataUrl', undefined)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12.5px] font-medium text-rose-600 hover:bg-rose-50 rounded-md"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Quitar
                      </button>
                    )}
                  </div>
                </div>

                {companies.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = companies.find((c) => c.id !== company.id);
                      onDeleteCompany(company.id);
                      if (next) setSelectedId(next.id);
                    }}
                    className="text-[12px] font-medium text-rose-600 hover:underline whitespace-nowrap"
                  >
                    Eliminar empresa
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                <div className="sm:col-span-2">
                  <label className={labelClass}>Razón social o nombre comercial</label>
                  <input
                    type="text"
                    value={company.name}
                    onChange={(e) => update('name', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>ID Fiscal / RFC / NIT / NIF</label>
                  <input
                    type="text"
                    value={company.taxId}
                    onChange={(e) => update('taxId', e.target.value)}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Autorizado por (predeterminado)</label>
                  <input
                    type="text"
                    value={company.defaultAuthorizedBy}
                    onChange={(e) => update('defaultAuthorizedBy', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Correo de compras</label>
                  <input
                    type="email"
                    value={company.email}
                    onChange={(e) => update('email', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Teléfono</label>
                  <input
                    type="text"
                    value={company.phone}
                    onChange={(e) => update('phone', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Dirección fiscal</label>
                  <input
                    type="text"
                    value={company.address}
                    onChange={(e) => update('address', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Dirección de entrega predeterminada</label>
                  <input
                    type="text"
                    value={company.shippingAddress}
                    onChange={(e) => update('shippingAddress', e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            {/* PO Sequence & Defaults */}
            <section className="space-y-3">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1D1D1F]">
                  Consecutivo y valores predeterminados
                </h2>
                <p className="text-[12.5px] text-slate-500 mt-0.5">
                  Próximo folio (5 dígitos) para esta empresa:{' '}
                  <span className="font-semibold text-[#0071E3] tabular-nums">
                    {formatPONumber(company.poPrefix, company.nextSequence)}
                  </span>
                </p>
              </div>
              <div className="bg-white border border-slate-200/90 rounded-lg p-5 space-y-3.5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  <div>
                    <label className={labelClass}>Prefijo (ej. OC)</label>
                    <input
                      type="text"
                      value={company.poPrefix}
                      onChange={(e) => update('poPrefix', e.target.value)}
                      placeholder="OC"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Siguiente consecutivo</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={7}
                      value={
                        sequenceDraft !== null
                          ? sequenceDraft
                          : String(company.nextSequence).padStart(5, '0')
                      }
                      onFocus={() =>
                        setSequenceDraft(String(company.nextSequence).padStart(5, '0'))
                      }
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 7);
                        setSequenceDraft(digits);
                        const parsed = parseInt(digits, 10);
                        if (Number.isFinite(parsed) && parsed >= 1) {
                          update('nextSequence', Math.min(9999999, parsed));
                        }
                      }}
                      onBlur={() => {
                        if (sequenceDraft !== null) {
                          const parsed = parseInt(sequenceDraft, 10);
                          const normalized = Number.isFinite(parsed) && parsed >= 1 ? Math.min(9999999, parsed) : 1;
                          update('nextSequence', normalized);
                        }
                        setSequenceDraft(null);
                      }}
                      placeholder="00001"
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Moneda</label>
                    <select
                      value={company.defaultCurrency}
                      onChange={(e) => update('defaultCurrency', e.target.value as CurrencyCode)}
                      className={inputClass}
                    >
                      {CURRENCY_OPTIONS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>IVA %</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={company.defaultTaxPercent}
                      onChange={(e) =>
                        update(
                          'defaultTaxPercent',
                          Math.min(100, Math.max(0, Number(e.target.value) || 0))
                        )
                      }
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Términos de pago</label>
                  <select
                    value={company.defaultPaymentTerms}
                    onChange={(e) => update('defaultPaymentTerms', e.target.value)}
                    className={inputClass}
                  >
                    {PAYMENT_TERMS_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Notas predeterminadas</label>
                  <textarea
                    rows={2}
                    value={company.defaultNotes}
                    onChange={(e) => update('defaultNotes', e.target.value)}
                    className={`${inputClass} resize-none`}
                  />
                </div>
              </div>
            </section>
          </>
        )}

        {/* Local Backup */}
        <section className="space-y-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1D1D1F]">Respaldo JSON</h2>
            <p className="text-[12.5px] text-slate-500 mt-0.5">
              Exporta o restaura todas tus empresas, órdenes y proveedores en un archivo local.
            </p>
          </div>
          <div className="bg-white border border-slate-200/90 rounded-lg p-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-[#1D1D1F] bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              <Download className="h-4 w-4 text-slate-500" />
              Exportar respaldo JSON
            </button>
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleBackupImport}
            />
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-[#1D1D1F] bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              <Upload className="h-4 w-4 text-slate-500" />
              Importar respaldo JSON
            </button>
          </div>
        </section>

        <section className="bg-[#F0F4F8]/70 border border-slate-200/80 rounded-lg p-5 flex items-start gap-3.5">
          <Laptop className="h-5 w-5 text-[#0071E3] shrink-0 mt-0.5" strokeWidth={1.75} />
          <div className="text-[12.5px] text-slate-600 leading-relaxed">
            <p className="font-semibold text-[#1D1D1F]">Usar como aplicación en el Dock de macOS</p>
            <p className="mt-1">
              En <span className="font-medium text-[#1D1D1F]">Safari</span>, abre el menú{' '}
              <span className="font-medium text-[#1D1D1F]">Archivo → Agregar al Dock…</span> para
              instalar Integra como una ventana independiente en tu Mac. En{' '}
              <span className="font-medium text-[#1D1D1F]">Chrome</span>, usa{' '}
              <span className="font-medium text-[#1D1D1F]">Guardar y compartir → Instalar página como app</span>.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
