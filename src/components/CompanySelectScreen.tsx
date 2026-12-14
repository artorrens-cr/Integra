import { useState } from 'react';
import { ArrowRight, Building2, Cloud, LogOut, Plus, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CompanyProfile } from '../types';
import { formatPONumber, generateId } from '../utils/format';

interface CompanySelectScreenProps {
  companies: CompanyProfile[];
  orderCounts: Record<string, number>;
  vendorCounts: Record<string, number>;
  user: User | null;
  authReady: boolean;
  syncing: boolean;
  syncNotice: string | null;
  onGoogleSignIn: () => void;
  onSignOut: () => void;
  onSelectCompany: (companyId: string) => void;
  onAddCompany: (company: CompanyProfile) => void;
}

export function CompanySelectScreen({
  companies,
  orderCounts,
  vendorCounts,
  user,
  authReady,
  syncing,
  syncNotice,
  onGoogleSignIn,
  onSignOut,
  onSelectCompany,
  onAddCompany,
}: CompanySelectScreenProps) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTaxId, setNewTaxId] = useState('');
  const [newPrefix, setNewPrefix] = useState('OC');
  const [newCurrency, setNewCurrency] = useState<'CRC' | 'USD'>('CRC');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const company: CompanyProfile = {
      id: generateId(),
      name: newName.trim(),
      taxId: newTaxId.trim(),
      email: '',
      phone: '',
      website: '',
      address: '',
      shippingAddress: '',
      poPrefix: newPrefix.trim() || 'OC',
      nextSequence: 1,
      defaultCurrency: newCurrency,
      defaultTaxPercent: 13,
      defaultPaymentTerms: 'Contado',
      defaultNotes: 'Favor de incluir el número de orden de compra en la factura.',
      defaultAuthorizedBy: '',
    };
    onAddCompany(company);
    setAdding(false);
    setNewName('');
    setNewTaxId('');
    setNewPrefix('OC');
  };

  return (
    <div className="min-h-full flex flex-col bg-[#F5F6F8]">
      {/* Subtle top bar with Google Sync */}
      <header className="w-full px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <img
            src="./icon.jpg"
            alt="Integra"
            className="h-7 w-7 rounded-[7px] shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
          />
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
            Integra
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!authReady ? (
            <span className="text-[12px] text-slate-400">Cargando…</span>
          ) : user ? (
            <div className="flex items-center gap-2.5 bg-white border border-slate-200/90 rounded-lg pl-2 pr-1.5 py-1 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Cuenta'}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full border border-slate-200 shrink-0"
                />
              ) : (
                <div className="h-6 w-6 rounded-full bg-[#0071E3] text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
                  {(user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="hidden sm:block leading-tight pr-1">
                <div className="text-[12px] font-medium text-[#1D1D1F] max-w-[160px] truncate">
                  {user.displayName || user.email}
                </div>
                <div className="text-[10.5px] text-slate-500">
                  {syncing ? 'Sincronizando…' : 'Sincronizado'}
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="p-1.5 text-slate-400 hover:text-[#1D1D1F] hover:bg-slate-100 rounded-md transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-[12.5px] font-medium text-[#1D1D1F] bg-white border border-slate-200/90 rounded-lg hover:bg-slate-50 hover:border-slate-300 transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
            >
              <Cloud className="h-3.5 w-3.5 text-[#0071E3]" />
              Sincronizar con Google
            </button>
          )}
        </div>
      </header>

      {syncNotice && (
        <div className="mx-6 mb-2 bg-slate-900 text-white text-[12.5px] px-4 py-2 rounded-lg text-center">
          {syncNotice}
        </div>
      )}

      {/* Centered Company Picker */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 pb-14 pt-4">
        <div className="w-full max-w-[780px] space-y-7">
          <div className="text-center space-y-2">
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[#1D1D1F]">
              Selecciona una empresa
            </h1>
            <p className="text-[14px] text-slate-500">
              Cada empresa mantiene sus propios consecutivos, órdenes y proveedores.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {companies.map((c) => {
              const ordersCount = orderCounts[c.id] || 0;
              const vendorsCount = vendorCounts[c.id] || 0;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectCompany(c.id)}
                  className="group text-left bg-white border border-slate-200/90 rounded-xl p-6 hover:border-[#0071E3] hover:shadow-[0_6px_24px_rgba(0,113,227,0.08)] transition-all flex flex-col justify-between gap-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {c.logoDataUrl ? (
                        <img
                          src={c.logoDataUrl}
                          alt={c.name}
                          className="h-12 w-12 object-contain rounded-lg border border-slate-200 bg-white shrink-0"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-lg bg-[#1D1D1F] text-white flex items-center justify-center text-[17px] font-semibold shrink-0">
                          {(c.name || 'E').trim().charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
                          {c.name}
                        </h2>
                        <p className="text-[12.5px] text-slate-500 truncate mt-0.5 tabular-nums">
                          {c.taxId ? `ID: ${c.taxId}` : 'Sin cédula configurada'}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-[#0071E3] group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3 text-[12px] text-slate-500 tabular-nums">
                    <span>
                      {ordersCount} {ordersCount === 1 ? 'orden' : 'órdenes'} · {vendorsCount}{' '}
                      {vendorsCount === 1 ? 'proveedor' : 'proveedores'}
                    </span>
                    <span className="font-semibold text-[#0071E3]">
                      {formatPONumber(c.poPrefix, c.nextSequence)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium text-white bg-[#0071E3] rounded-lg hover:bg-[#0062C4] transition-colors shadow-[0_1px_3px_rgba(0,113,227,0.28)]"
            >
              <Plus className="h-4 w-4" />
              Agregar otra empresa
            </button>
          </div>
        </div>
      </div>

      {adding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 backdrop-blur-[2px] p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#0071E3]" />
                <h3 className="text-[15px] font-semibold text-[#1D1D1F]">Nueva empresa</h3>
              </div>
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="p-1 text-slate-400 hover:text-[#1D1D1F] rounded"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3.5">
              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1">
                  Nombre o razón social *
                </label>
                <input
                  required
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ej. Grupo Integra S.A."
                  className="w-full px-3 py-2 text-[13.5px] bg-white border border-slate-200 rounded-md text-[#1D1D1F]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1">
                  Cédula jurídica / NIF
                </label>
                <input
                  type="text"
                  value={newTaxId}
                  onChange={(e) => setNewTaxId(e.target.value)}
                  placeholder="Ej. 3-101-123456"
                  className="w-full px-3 py-2 text-[13.5px] bg-white border border-slate-200 rounded-md text-[#1D1D1F] tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-slate-500 mb-1">
                    Prefijo de folio
                  </label>
                  <input
                    type="text"
                    value={newPrefix}
                    onChange={(e) => setNewPrefix(e.target.value)}
                    placeholder="OC"
                    className="w-full px-3 py-2 text-[13.5px] bg-white border border-slate-200 rounded-md text-[#1D1D1F]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-slate-500 mb-1">
                    Moneda
                  </label>
                  <select
                    value={newCurrency}
                    onChange={(e) => setNewCurrency(e.target.value as 'CRC' | 'USD')}
                    className="w-full px-3 py-2 text-[13.5px] bg-white border border-slate-200 rounded-md text-[#1D1D1F]"
                  >
                    <option value="CRC">CRC (₡)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>
              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="px-3.5 py-2 text-[13px] font-medium text-slate-600 hover:bg-slate-100 rounded-md"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-[13px] font-medium text-white bg-[#0071E3] hover:bg-[#0062C4] rounded-md"
                >
                  Crear empresa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
