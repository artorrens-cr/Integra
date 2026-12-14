import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowLeftRight,
  Building2,
  ChevronLeft,
  FileText,
  FileUp,
  Menu,
  Plus,
  Printer,
  Settings,
  X,
} from 'lucide-react';
import { CompanySelectScreen } from './components/CompanySelectScreen';
import { OrdersList } from './components/OrdersList';
import { POEditor, type EditorPaneMode } from './components/POEditor';
import { QuoteImportModal } from './components/QuoteImportModal';
import { SettingsView } from './components/SettingsView';
import { VendorsView } from './components/VendorsView';
import {
  DEFAULT_COMPANIES,
  DEFAULT_ORDERS,
  DEFAULT_VENDORS,
  loadCompaniesFromStorage,
  loadFromStorage,
  saveToStorage,
  STORAGE_KEYS,
} from './data/defaults';
import { auth, googleProvider } from './firebase';
import {
  createOrderAndIncrementCompany,
  deleteCompanyDoc,
  deleteOrderDoc,
  deleteVendorDoc,
  loadUserWorkspace,
  saveCompanyDoc,
  saveOrderDoc,
  saveVendorDoc,
  saveVendorsBatch,
  seedUserWorkspace,
  updateOrderStatusDoc,
} from './services/firestoreSync';
import type {
  AppBackup,
  AppView,
  CompanyProfile,
  POStatus,
  PurchaseOrder,
  Vendor,
} from './types';
import {
  addDaysISO,
  downloadFile,
  formatPONumber,
  generateId,
  getNextAvailableSequence,
  parsePONumberSequence,
  printPOWithTitle,
  todayISO,
} from './utils/format';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const [companies, setCompanies] = useState<CompanyProfile[]>(() => loadCompaniesFromStorage());
  const [vendors, setVendors] = useState<Vendor[]>(() => {
    const loaded = loadFromStorage<Vendor[]>(STORAGE_KEYS.vendors, DEFAULT_VENDORS);
    const fallbackId = loadCompaniesFromStorage()[0]?.id || 'comp-1';
    return loaded.map((v) => ({ ...v, companyId: v.companyId || fallbackId }));
  });
  const [orders, setOrders] = useState<PurchaseOrder[]>(() => {
    const loaded = loadFromStorage<PurchaseOrder[]>(STORAGE_KEYS.orders, DEFAULT_ORDERS);
    const fallbackId = loadCompaniesFromStorage()[0]?.id || 'comp-1';
    return loaded.map((po) => ({ ...po, companyId: po.companyId || fallbackId }));
  });

  // Start screen: null means user selects which company to enter
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [view, setView] = useState<AppView>('ordenes');
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [paneMode, setPaneMode] = useState<EditorPaneMode>('dividida');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [quoteCreateOpen, setQuoteCreateOpen] = useState(false);

  // Debounce timers for Firestore writes during live editing
  const orderSaveTimers = useRef<Record<string, number>>({});
  const companySaveTimers = useRef<Record<string, number>>({});

  // Auth listener & initial Firestore workspace hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) return;

      setSyncing(true);
      try {
        const remote = await loadUserWorkspace(nextUser.uid);
        if (remote.companies.length === 0) {
          // First sign-in: seed current local data into user's private Google workspace
          const seedCompanies = companies.length > 0 ? companies : DEFAULT_COMPANIES;
          await seedUserWorkspace(nextUser.uid, seedCompanies, vendors, [], orders);
          setCompanies(seedCompanies);
        } else {
          const fallbackCompanyId = remote.companies[0]?.id || 'comp-1';
          setCompanies(remote.companies);
          setVendors(
            remote.vendors.map((v) => ({
              ...v,
              companyId: v.companyId || fallbackCompanyId,
            }))
          );
          setOrders(
            remote.orders.map((o) => ({
              ...o,
              companyId: o.companyId || fallbackCompanyId,
            }))
          );
          setSelectedCompanyId((prev) =>
            prev && remote.companies.some((c) => c.id === prev) ? prev : null
          );
        }
      } catch (err) {
        console.error('Error syncing workspace:', err);
        setSyncNotice('No se pudo sincronizar con Google.');
        window.setTimeout(() => setSyncNotice(null), 3500);
      } finally {
        setSyncing(false);
      }
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist to localStorage as instant local cache
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.companies, companies);
  }, [companies]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.vendors, vendors);
  }, [vendors]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.orders, orders);
  }, [orders]);

  // Responsive fallback: default to edit mode on narrower screens
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const sync = () => {
      if (mq.matches && paneMode === 'dividida') {
        setPaneMode('editar');
      }
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, [paneMode]);

  const currentCompany = useMemo(() => {
    if (!selectedCompanyId) return null;
    return companies.find((c) => c.id === selectedCompanyId) ?? null;
  }, [companies, selectedCompanyId]);

  const companyOrders = useMemo(() => {
    if (!selectedCompanyId) return [];
    return orders.filter((o) => o.companyId === selectedCompanyId);
  }, [orders, selectedCompanyId]);

  const companyVendors = useMemo(() => {
    if (!selectedCompanyId) return [];
    return vendors.filter((v) => v.companyId === selectedCompanyId);
  }, [vendors, selectedCompanyId]);

  const orderCountsByCompany = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const o of orders) {
      counts[o.companyId] = (counts[o.companyId] || 0) + 1;
    }
    return counts;
  }, [orders]);

  const vendorCountsByCompany = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const v of vendors) {
      counts[v.companyId] = (counts[v.companyId] || 0) + 1;
    }
    return counts;
  }, [vendors]);

  const activeOrder = useMemo(
    () => companyOrders.find((o) => o.id === activeOrderId) ?? null,
    [companyOrders, activeOrderId]
  );

  const activeCompany = currentCompany ?? companies[0] ?? DEFAULT_COMPANIES[0];

  const handleGoogleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      console.error('Google Sign-In error:', code, err);

      let message = 'No se pudo iniciar sesión con Google.';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        message = 'La ventana de Google se cerró antes de completar el acceso.';
      } else if (code === 'auth/popup-blocked') {
        message = 'El navegador bloqueó la ventana de Google. Permite ventanas emergentes e intenta de nuevo.';
      } else if (code === 'auth/unauthorized-domain') {
        message = `El dominio "${window.location.hostname}" no está autorizado en Firebase Auth para iniciar sesión con Google.`;
      } else if (code === 'auth/operation-not-allowed') {
        message = 'El inicio de sesión con Google no está habilitado en Firebase.';
      } else if (code === 'auth/network-request-failed') {
        message = 'Error de conexión al intentar conectar con Google.';
      } else if (code) {
        message = `No se pudo iniciar sesión con Google (${code}).`;
      }

      setSyncNotice(message);
      window.setTimeout(() => setSyncNotice(null), 7000);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setSyncNotice('Sesión cerrada. Tus datos siguen guardados localmente.');
      window.setTimeout(() => setSyncNotice(null), 3000);
    } catch (err) {
      console.error('Sign-Out error:', err);
    }
  };

  const requestNewOrder = (presetVendor?: Vendor) => {
    setMobileMenuOpen(false);
    if (!currentCompany) return;
    createOrderForCompany(currentCompany, presetVendor);
  };

  const createOrderForCompany = (selectedCompany: CompanyProfile, presetVendor?: Vendor) => {
    const issue = todayISO();
    const companyExistingOrders = orders.filter((o) => o.companyId === selectedCompany.id);
    const assignedSeq = getNextAvailableSequence(
      selectedCompany.poPrefix,
      selectedCompany.nextSequence,
      companyExistingOrders
    );
    const poNumber = formatPONumber(selectedCompany.poPrefix, assignedSeq);
    const nextSeq = getNextAvailableSequence(selectedCompany.poPrefix, assignedSeq + 1, [
      ...companyExistingOrders,
      { poNumber },
    ]);

    const newOrder: PurchaseOrder = {
      id: generateId(),
      companyId: selectedCompany.id,
      poNumber,
      status: 'borrador',
      issueDate: issue,
      deliveryDate: addDaysISO(issue, 7),
      currency: selectedCompany.defaultCurrency,
      paymentTerms: presetVendor?.defaultPaymentTerms || selectedCompany.defaultPaymentTerms,
      reference: '',
      vendorId: presetVendor?.id,
      vendorName: presetVendor?.name || '',
      vendorContact: presetVendor?.contactName || '',
      vendorEmail: presetVendor?.email || '',
      vendorPhone: presetVendor?.phone || '',
      vendorTaxId: presetVendor?.taxId || '',
      vendorAddress: presetVendor?.address || '',
      shipToAddress: selectedCompany.shippingAddress || selectedCompany.address,
      items: [
        {
          id: generateId(),
          sku: '',
          description: '',
          quantity: 1,
          unit: 'pza',
          unitPrice: 0,
          discountPercent: 0,
          taxPercent: selectedCompany.defaultTaxPercent,
        },
      ],
      globalDiscountPercent: 0,
      shippingCost: 0,
      notes: selectedCompany.defaultNotes,
      terms: 'Precios vigentes según cotización confirmada.',
      authorizedBy: selectedCompany.defaultAuthorizedBy,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setOrders((prev) => [newOrder, ...prev]);
    setCompanies((prev) =>
      prev.map((c) => (c.id === selectedCompany.id ? { ...c, nextSequence: nextSeq } : c))
    );
    setActiveOrderId(newOrder.id);
    setView('editor');
    setPaneMode(window.innerWidth >= 1024 ? 'dividida' : 'editar');

    if (user) {
      void createOrderAndIncrementCompany(user.uid, newOrder, selectedCompany.id, nextSeq);
    }
  };

  const handleOpenOrder = (orderId: string, openPreview = false) => {
    setActiveOrderId(orderId);
    setView('editor');
    if (openPreview) {
      setPaneMode('previa');
    } else {
      setPaneMode(window.innerWidth >= 1024 ? 'dividida' : 'editar');
    }
    setMobileMenuOpen(false);
  };

  const handleUpdateOrder = (updated: PurchaseOrder) => {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    if (user) {
      const uid = user.uid;
      window.clearTimeout(orderSaveTimers.current[updated.id]);
      orderSaveTimers.current[updated.id] = window.setTimeout(() => {
        void saveOrderDoc(uid, updated);
      }, 1000);
    }
  };

  const handleSwitchOrderCompany = (nextCompanyId: string) => {
    if (!activeOrder || activeOrder.companyId === nextCompanyId) return;
    const targetCompany = companies.find((c) => c.id === nextCompanyId);
    if (!targetCompany) return;

    const targetExistingOrders = orders.filter((o) => o.companyId === targetCompany.id);
    const assignedSeq = getNextAvailableSequence(
      targetCompany.poPrefix,
      targetCompany.nextSequence,
      targetExistingOrders
    );
    const poNumber = formatPONumber(targetCompany.poPrefix, assignedSeq);
    const nextSeq = getNextAvailableSequence(targetCompany.poPrefix, assignedSeq + 1, [
      ...targetExistingOrders,
      { poNumber },
    ]);

    const updated: PurchaseOrder = {
      ...activeOrder,
      companyId: targetCompany.id,
      poNumber,
      shipToAddress: targetCompany.shippingAddress || targetCompany.address,
      authorizedBy: targetCompany.defaultAuthorizedBy || activeOrder.authorizedBy,
      updatedAt: new Date().toISOString(),
    };

    setSelectedCompanyId(targetCompany.id);
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    setCompanies((prev) =>
      prev.map((c) => (c.id === targetCompany.id ? { ...c, nextSequence: nextSeq } : c))
    );

    if (user) {
      void createOrderAndIncrementCompany(user.uid, updated, targetCompany.id, nextSeq);
    }
  };

  const handleDuplicateOrder = (orderId: string) => {
    const source = orders.find((o) => o.id === orderId);
    if (!source) return;
    const issuingCompany = companies.find((c) => c.id === source.companyId) || companies[0];
    if (!issuingCompany) return;

    const companyExistingOrders = orders.filter((o) => o.companyId === issuingCompany.id);
    const assignedSeq = getNextAvailableSequence(
      issuingCompany.poPrefix,
      issuingCompany.nextSequence,
      companyExistingOrders
    );
    const poNumber = formatPONumber(issuingCompany.poPrefix, assignedSeq);
    const nextSeq = getNextAvailableSequence(issuingCompany.poPrefix, assignedSeq + 1, [
      ...companyExistingOrders,
      { poNumber },
    ]);

    const now = new Date().toISOString();
    const copy: PurchaseOrder = {
      ...source,
      id: generateId(),
      companyId: issuingCompany.id,
      poNumber,
      status: 'borrador',
      issueDate: todayISO(),
      items: source.items.map((item) => ({ ...item, id: generateId() })),
      createdAt: now,
      updatedAt: now,
    };

    setOrders((prev) => [copy, ...prev]);
    setCompanies((prev) =>
      prev.map((c) => (c.id === issuingCompany.id ? { ...c, nextSequence: nextSeq } : c))
    );
    setActiveOrderId(copy.id);
    setView('editor');

    if (user) {
      void createOrderAndIncrementCompany(user.uid, copy, issuingCompany.id, nextSeq);
    }
  };

  const handleDeleteOrder = (orderId: string) => {
    const orderToDelete = orders.find((o) => o.id === orderId);
    let sequenceRelease: { companyId: string; nextSequence: number } | undefined;

    if (orderToDelete) {
      const company = companies.find((c) => c.id === orderToDelete.companyId);
      if (company) {
        const deletedSeq = parsePONumberSequence(orderToDelete.poNumber, company.poPrefix);
        if (deletedSeq !== null && deletedSeq < company.nextSequence) {
          sequenceRelease = { companyId: company.id, nextSequence: deletedSeq };
          setCompanies((prev) =>
            prev.map((c) => (c.id === company.id ? { ...c, nextSequence: deletedSeq } : c))
          );
        }
      }
    }

    setOrders((prev) => {
      const next = prev.filter((o) => o.id !== orderId);
      if (activeOrderId === orderId) {
        setActiveOrderId(next[0]?.id ?? null);
        if (view === 'editor') setView('ordenes');
      }
      return next;
    });
    if (user) {
      void deleteOrderDoc(user.uid, orderId, sequenceRelease);
    }
  };

  const handleChangeStatus = (orderId: string, status: POStatus) => {
    const updatedAt = new Date().toISOString();
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status, updatedAt } : o))
    );
    if (user) {
      void updateOrderStatusDoc(user.uid, orderId, status, updatedAt);
    }
  };

  const handleSaveCompany = (updated: CompanyProfile) => {
    setCompanies((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    if (user) {
      const uid = user.uid;
      window.clearTimeout(companySaveTimers.current[updated.id]);
      companySaveTimers.current[updated.id] = window.setTimeout(() => {
        void saveCompanyDoc(uid, updated);
      }, 1000);
    }
  };

  const handleAddCompany = (newCompany: CompanyProfile) => {
    setCompanies((prev) => [...prev, newCompany]);
    if (user) {
      void saveCompanyDoc(user.uid, newCompany);
    }
  };

  const handleDeleteCompany = (companyId: string) => {
    if (companies.length <= 1) return;
    setCompanies((prev) => prev.filter((c) => c.id !== companyId));
    if (selectedCompanyId === companyId) {
      setSelectedCompanyId(null);
      setActiveOrderId(null);
      setView('ordenes');
    }
    if (user) {
      void deleteCompanyDoc(user.uid, companyId);
    }
  };

  const handleSaveVendor = (vendor: Vendor) => {
    setVendors((prev) => {
      const exists = prev.some((v) => v.id === vendor.id);
      return exists ? prev.map((v) => (v.id === vendor.id ? vendor : v)) : [vendor, ...prev];
    });
    if (user) {
      void saveVendorDoc(user.uid, vendor);
    }
  };

  const handleImportVendors = (imported: Vendor[]) => {
    if (imported.length === 0) return;
    setVendors((prev) => [...imported, ...prev]);
    if (user) {
      void saveVendorsBatch(user.uid, imported);
    }
  };

  const handleSaveVendorFromOrder = (data: Omit<Vendor, 'id' | 'companyId'>) => {
    const newVendor: Vendor = {
      id: generateId(),
      companyId: activeCompany.id,
      ...data,
    };
    setVendors((prev) => [newVendor, ...prev]);
    if (user) {
      void saveVendorDoc(user.uid, newVendor);
    }
    if (activeOrder) {
      handleUpdateOrder({ ...activeOrder, vendorId: newVendor.id });
    }
  };

  const handleCopyVendorToCompany = (vendor: Vendor, targetCompanyId: string) => {
    const copy: Vendor = {
      ...vendor,
      id: generateId(),
      companyId: targetCompanyId,
    };
    setVendors((prev) => [copy, ...prev]);
    if (user) {
      void saveVendorDoc(user.uid, copy);
    }
  };

  const handleDeleteVendor = (vendorId: string) => {
    setVendors((prev) => prev.filter((v) => v.id !== vendorId));
    if (user) {
      void deleteVendorDoc(user.uid, vendorId);
    }
  };

  const handleExportBackup = () => {
    const payload: AppBackup = {
      version: 2,
      exportedAt: new Date().toISOString(),
      companies,
      vendors,
      catalog: [],
      orders,
    };
    downloadFile(
      JSON.stringify(payload, null, 2),
      `integra-respaldo-${todayISO()}.json`,
      'application/json'
    );
  };

  const handleImportBackup = async (backup: AppBackup) => {
    const fallbackId = backup.companies[0]?.id || 'comp-1';
    setCompanies(backup.companies);
    const normalizedVendors = Array.isArray(backup.vendors)
      ? backup.vendors.map((v) => ({ ...v, companyId: v.companyId || fallbackId }))
      : [];
    setVendors(normalizedVendors);
    if (Array.isArray(backup.orders)) {
      const normalized = backup.orders.map((po) => ({
        ...po,
        companyId: po.companyId || fallbackId,
      }));
      setOrders(normalized);
      setActiveOrderId(null);
      if (user) {
        await seedUserWorkspace(user.uid, backup.companies, normalizedVendors, [], normalized);
      }
    }
  };

  const recentOrders = useMemo(
    () => [...companyOrders].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5),
    [companyOrders]
  );

  const navItems: { id: AppView; label: string; icon: typeof FileText; count?: number }[] = [
    { id: 'ordenes', label: 'Órdenes', icon: FileText, count: companyOrders.length },
    { id: 'proveedores', label: 'Proveedores', icon: Building2, count: companyVendors.length },
    { id: 'configuracion', label: 'Configuración', icon: Settings },
  ];

  const pageTitle =
    view === 'ordenes'
      ? 'Órdenes de compra'
      : view === 'proveedores'
      ? 'Proveedores'
      : view === 'configuracion'
      ? 'Configuración'
      : activeOrder?.poNumber || 'Editor de orden';

  if (!currentCompany) {
    return (
      <CompanySelectScreen
        companies={companies}
        orderCounts={orderCountsByCompany}
        vendorCounts={vendorCountsByCompany}
        user={user}
        authReady={authReady}
        syncing={syncing}
        syncNotice={syncNotice}
        onGoogleSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onSelectCompany={(companyId) => {
          setSelectedCompanyId(companyId);
          setActiveOrderId(null);
          setView('ordenes');
        }}
        onAddCompany={handleAddCompany}
      />
    );
  }

  return (
    <div className="h-full flex bg-[#F5F6F8] text-[#1D1D1F] overflow-hidden">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-30 bg-black/25 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* macOS-style Sidebar */}
      <aside
        className={`no-print fixed lg:static inset-y-0 left-0 z-40 w-[252px] shrink-0 bg-[#ECEEF2]/95 backdrop-blur-xl border-r border-slate-200/90 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200/60">
          <div className="flex items-center gap-2.5">
            <img
              src="./icon.jpg"
              alt="Integra"
              className="h-6 w-6 rounded-[6px] shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
            />
            <span className="text-[16px] font-bold tracking-[-0.02em] text-[#1D1D1F]">Integra</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="p-1 text-slate-500 hover:text-[#1D1D1F] lg:hidden"
            aria-label="Cerrar menú"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active Company Switcher */}
        <div className="px-3.5 pt-3">
          <button
            type="button"
            onClick={() => {
              setSelectedCompanyId(null);
              setActiveOrderId(null);
              setMobileMenuOpen(false);
            }}
            className="w-full px-2.5 py-2 rounded-lg bg-white/80 border border-slate-200/80 hover:border-[#0071E3] hover:bg-white transition-colors flex items-center justify-between gap-2 text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {currentCompany.logoDataUrl ? (
                <img
                  src={currentCompany.logoDataUrl}
                  alt={currentCompany.name}
                  className="h-7 w-7 object-contain rounded border border-slate-200 bg-white shrink-0"
                />
              ) : (
                <div className="h-7 w-7 rounded bg-[#1D1D1F] text-white text-[12px] font-semibold flex items-center justify-center shrink-0">
                  {(currentCompany.name || 'E').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[12.5px] font-semibold text-[#1D1D1F] truncate">
                  {currentCompany.name}
                </div>
                <div className="text-[10.5px] text-slate-400">Cambiar empresa</div>
              </div>
            </div>
            <ArrowLeftRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          </button>
        </div>

        {/* Primary CTA */}
        <div className="p-3.5">
          <button
            type="button"
            onClick={() => requestNewOrder()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-white bg-[#0071E3] rounded-md hover:bg-[#0062C4] transition-colors shadow-[0_1px_2px_rgba(0,113,227,0.25)]"
          >
            <Plus className="h-4 w-4" />
            Nueva orden
          </button>
        </div>

        {/* Primary Navigation */}
        <nav className="px-2.5 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = view === item.id || (view === 'editor' && item.id === 'ordenes');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full px-3 py-2 rounded-md flex items-center justify-between text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                    : 'text-slate-600 hover:text-[#1D1D1F] hover:bg-black/[0.04]'
                }`}
              >
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <Icon
                    className={`h-4 w-4 ${isActive ? 'text-[#0071E3]' : 'text-slate-400'}`}
                    strokeWidth={1.8}
                  />
                  {item.label}
                </span>
                {typeof item.count === 'number' && (
                  <span className="text-[11.5px] tabular-nums text-slate-400">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Recent Orders Quick Access */}
        {recentOrders.length > 0 && (
          <div className="mt-6 px-3.5 flex-1 overflow-y-auto">
            <p className="px-2 mb-1.5 text-[11px] font-semibold text-slate-400">Recientes</p>
            <div className="space-y-0.5">
              {recentOrders.map((po) => {
                const isSelected = view === 'editor' && activeOrderId === po.id;
                return (
                  <button
                    key={po.id}
                    type="button"
                    onClick={() => handleOpenOrder(po.id)}
                    className={`w-full px-2 py-1.5 rounded-md text-left transition-colors ${
                      isSelected ? 'bg-[#0071E3]/[0.1] text-[#0071E3]' : 'hover:bg-black/[0.04]'
                    }`}
                  >
                    <div className="text-[12px] font-medium truncate tabular-nums">
                      {po.poNumber}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {po.vendorName || 'Sin proveedor'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Shell */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Single-Row Toolbar */}
        <header className="no-print h-14 shrink-0 bg-white border-b border-slate-200/90 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú"
              className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {view === 'editor' && (
              <button
                type="button"
                onClick={() => setView('ordenes')}
                className="inline-flex items-center gap-1 text-[13px] font-medium text-slate-500 hover:text-[#1D1D1F] transition-colors whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Órdenes</span>
              </button>
            )}

            <h1 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {view === 'editor' && activeOrder && (
              <>
                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
                  <button
                    type="button"
                    onClick={() => setPaneMode('editar')}
                    className={`px-2.5 py-1 text-[12px] font-medium rounded-[5px] transition-all whitespace-nowrap ${
                      paneMode === 'editar'
                        ? 'bg-white text-[#1D1D1F] shadow-sm'
                        : 'text-slate-600 hover:text-[#1D1D1F]'
                    }`}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaneMode('dividida')}
                    className={`hidden lg:inline-flex px-2.5 py-1 text-[12px] font-medium rounded-[5px] transition-all whitespace-nowrap ${
                      paneMode === 'dividida'
                        ? 'bg-white text-[#1D1D1F] shadow-sm'
                        : 'text-slate-600 hover:text-[#1D1D1F]'
                    }`}
                  >
                    Dividida
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaneMode('previa')}
                    className={`px-2.5 py-1 text-[12px] font-medium rounded-[5px] transition-all whitespace-nowrap ${
                      paneMode === 'previa'
                        ? 'bg-white text-[#1D1D1F] shadow-sm'
                        : 'text-slate-600 hover:text-[#1D1D1F]'
                    }`}
                  >
                    Vista previa
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (paneMode === 'editar') {
                      setPaneMode('previa');
                      window.setTimeout(() => printPOWithTitle(activeOrder?.poNumber), 120);
                    } else {
                      printPOWithTitle(activeOrder?.poNumber);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-white bg-[#1D1D1F] rounded-md hover:bg-[#333336] transition-colors whitespace-nowrap shrink-0"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Imprimir / PDF</span>
                </button>
              </>
            )}

            {view === 'ordenes' && (
              <>
                <button
                  type="button"
                  onClick={() => setQuoteCreateOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-[#1D1D1F] bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <FileUp className="h-3.5 w-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Desde cotización</span>
                </button>
                <button
                  type="button"
                  onClick={() => requestNewOrder()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-white bg-[#0071E3] rounded-md hover:bg-[#0062C4] transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nueva orden
                </button>
              </>
            )}
          </div>
        </header>

        {syncNotice && (
          <div className="no-print bg-slate-900 text-white text-[12.5px] px-5 py-2 text-center">
            {syncNotice}
          </div>
        )}

        {/* Active View */}
        {view === 'ordenes' && (
          <OrdersList
            orders={companyOrders}
            company={currentCompany}
            onCreateNew={() => requestNewOrder()}
            onOpenOrder={handleOpenOrder}
            onDuplicateOrder={handleDuplicateOrder}
            onDeleteOrder={handleDeleteOrder}
            onChangeStatus={handleChangeStatus}
          />
        )}

        {view === 'editor' && activeOrder && (
          <POEditor
            order={activeOrder}
            company={activeCompany}
            companies={companies}
            vendors={companyVendors}
            paneMode={paneMode}
            onChange={handleUpdateOrder}
            onSwitchCompany={handleSwitchOrderCompany}
            onSaveVendorFromOrder={handleSaveVendorFromOrder}
            onDuplicate={() => handleDuplicateOrder(activeOrder.id)}
            onDelete={() => handleDeleteOrder(activeOrder.id)}
          />
        )}

        {view === 'proveedores' && (
          <VendorsView
            activeCompany={currentCompany}
            otherCompanies={companies.filter((c) => c.id !== currentCompany.id)}
            vendors={companyVendors}
            onSaveVendor={handleSaveVendor}
            onImportVendors={handleImportVendors}
            onCopyVendorToCompany={handleCopyVendorToCompany}
            onDeleteVendor={handleDeleteVendor}
            onCreateOrderForVendor={(vendor) => requestNewOrder(vendor)}
          />
        )}

        {view === 'configuracion' && (
          <SettingsView
            company={currentCompany}
            canDeleteCompany={companies.length > 1}
            onSaveCompany={handleSaveCompany}
            onDeleteCompany={handleDeleteCompany}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
          />
        )}
      </main>

      {/* Create PO from Quote PDF/Image Modal */}
      {quoteCreateOpen && (
        <QuoteImportModal
          mode="create"
          companies={[currentCompany]}
          vendors={companyVendors}
          onClose={() => setQuoteCreateOpen(false)}
          onApply={(data) => {
            const targetCompany = currentCompany;
            const issue = todayISO();
            const companyExistingOrders = orders.filter((o) => o.companyId === targetCompany.id);
            const assignedSeq = getNextAvailableSequence(
              targetCompany.poPrefix,
              targetCompany.nextSequence,
              companyExistingOrders
            );
            const poNumber = formatPONumber(targetCompany.poPrefix, assignedSeq);
            const nextSeq = getNextAvailableSequence(targetCompany.poPrefix, assignedSeq + 1, [
              ...companyExistingOrders,
              { poNumber },
            ]);

            const newOrder: PurchaseOrder = {
              id: generateId(),
              companyId: targetCompany.id,
              poNumber,
              status: 'borrador',
              issueDate: issue,
              deliveryDate: data.deliveryDate || addDaysISO(issue, 7),
              currency: data.currency || targetCompany.defaultCurrency,
              paymentTerms: data.paymentTerms || targetCompany.defaultPaymentTerms,
              reference: data.reference,
              vendorId: data.vendorId,
              vendorName: data.vendorName,
              vendorContact: data.vendorContact,
              vendorEmail: data.vendorEmail,
              vendorPhone: data.vendorPhone,
              vendorTaxId: data.vendorTaxId,
              vendorAddress: data.vendorAddress,
              shipToAddress: targetCompany.shippingAddress || targetCompany.address,
              items: data.items,
              globalDiscountPercent: data.globalDiscountPercent,
              shippingCost: data.shippingCost,
              notes: data.notes || targetCompany.defaultNotes,
              terms: 'Precios vigentes según cotización confirmada.',
              authorizedBy: targetCompany.defaultAuthorizedBy,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };

            setOrders((prev) => [newOrder, ...prev]);
            setCompanies((prev) =>
              prev.map((c) => (c.id === targetCompany.id ? { ...c, nextSequence: nextSeq } : c))
            );
            setActiveOrderId(newOrder.id);
            setView('editor');
            setPaneMode(window.innerWidth >= 1024 ? 'dividida' : 'editar');
            setQuoteCreateOpen(false);

            if (user) {
              void createOrderAndIncrementCompany(user.uid, newOrder, targetCompany.id, nextSeq);
            }
          }}
        />
      )}
    </div>
  );
}
