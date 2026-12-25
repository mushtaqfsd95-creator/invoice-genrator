/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  CalendarRange,
  DatabaseBackup,
  FileText,
  LayoutDashboard,
  Lock,
  Menu,
  PieChart,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { Customer, Expense, NavSection, Order, Payment } from './types';
import { BusinessProvider, useBusiness } from './context/BusinessContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen, LockScreen } from './components/AuthGate';
import { BrandMark } from './components/ui/Modal';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { CustomerModal } from './components/modals/CustomerModal';
import { OrderModal } from './components/modals/OrderModal';
import { PaymentModal } from './components/modals/PaymentModal';
import { ExpenseModal } from './components/modals/ExpenseModal';
import { DashboardPage } from './pages/DashboardPage';
import { CustomersPage } from './pages/CustomersPage';
import { OrdersPage } from './pages/OrdersPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { WeeklyAccountsPage } from './pages/WeeklyAccountsPage';
import { MonthlyReportsPage } from './pages/MonthlyReportsPage';
import { YearlyReportsPage } from './pages/YearlyReportsPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { BackupRestorePage } from './pages/BackupRestorePage';
import { SettingsPage } from './pages/SettingsPage';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers / Parties', icon: Users },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'payments', label: 'Payments', icon: Wallet },
  { id: 'weekly', label: 'Weekly Accounts', icon: CalendarDays },
  { id: 'monthly', label: 'Monthly Reports', icon: CalendarRange },
  { id: 'yearly', label: 'Yearly Reports', icon: BarChart3 },
  { id: 'invoices', label: 'Invoices', icon: FileText },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'analytics', label: 'Business Analytics', icon: PieChart },
  { id: 'backup', label: 'Backup & Restore', icon: DatabaseBackup },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function WorkspaceShell() {
  const {
    authReady,
    user,
    loadingData,
    isLocked,
    settings,
    logoDataUrl,
    refreshAll,
    lockNow,
    toasts,
    dismissToast,
  } = useBusiness();

  const [active, setActive] = useState<NavSection>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Selected Customer detail view
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  // Invoice prefill
  const [invoicePrefill, setInvoicePrefill] = useState<{ customerId?: string; orderId?: string } | null>(null);

  // Modals
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [orderDefaultCustomerId, setOrderDefaultCustomerId] = useState<string | undefined>(undefined);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [paymentDefaultCustomerId, setPaymentDefaultCustomerId] = useState<string | undefined>(undefined);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto w-10 h-10 bg-neutral-950 text-white font-display font-bold flex items-center justify-center rounded-md">
            MZ
          </div>
          <p className="text-xs text-neutral-500 mt-3">Loading MZ HOSIERY…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (isLocked) {
    return <LockScreen />;
  }

  const navigate = (section: NavSection) => {
    setActive(section);
    if (section !== 'customers') {
      setSelectedCustomerId(null);
    }
    setSidebarOpen(false);
  };

  const openCustomerDetail = (customerId: string) => {
    setSelectedCustomerId(customerId);
    setActive('customers');
    setSidebarOpen(false);
  };

  const openGenerateInvoice = (customerId?: string, orderId?: string) => {
    setInvoicePrefill({ customerId, orderId });
    setActive('invoices');
    setSidebarOpen(false);
  };

  const activeNavItem = NAV_ITEMS.find((n) => n.id === active);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-neutral-950 text-white select-none">
      <div className="flex items-center justify-between px-5 h-16 border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="flex items-center gap-3 text-left cursor-pointer min-w-0"
        >
          <BrandMark logoDataUrl={logoDataUrl} size={32} inverted />
          <div className="min-w-0">
            <p className="font-display font-bold text-sm tracking-tight leading-none truncate">
              {settings.businessName || 'MZ HOSIERY'}
            </p>
            <p className="text-[11px] text-neutral-400 mt-1 truncate">
              Smart Management
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 text-neutral-400 hover:text-white rounded cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isCurrent = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isCurrent
                  ? 'bg-white text-neutral-950'
                  : 'text-neutral-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isCurrent ? 'text-neutral-950' : 'text-neutral-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-white/10 text-[11px] text-neutral-400 shrink-0">
        <p className="text-neutral-200 font-medium truncate">{user.email}</p>
        <p className="mt-0.5">Currency: {settings.currency} ({settings.currencySymbol})</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-neutral-50/40 text-neutral-950">
      {/* Desktop Black Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex no-print"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSidebarOpen(false);
          }}
        >
          <div className="w-72 max-w-[82vw] h-full shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 print:pl-0">
        {/* Clean Single-Row Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-neutral-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-neutral-700 hover:bg-neutral-100 rounded-md cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-neutral-950 truncate whitespace-nowrap">
              {activeNavItem?.label || 'Dashboard'}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs text-neutral-600 bg-neutral-100 hover:bg-neutral-200/70 border border-neutral-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search records…</span>
              <span className="hidden md:inline font-mono text-[10px] text-neutral-400">Ctrl K</span>
            </button>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="p-2 text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 rounded-md transition-colors cursor-pointer"
              title="Refresh data from database"
              aria-label="Refresh data"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
            </button>
            {settings.lockPasscodeHash && (
              <button
                type="button"
                onClick={lockNow}
                className="p-2 text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 rounded-md transition-colors cursor-pointer"
                title="Lock screen"
                aria-label="Lock screen"
              >
                <Lock className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto print:p-0 print:max-w-none">
          {loadingData && active === 'dashboard' ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-14 bg-neutral-100 rounded-lg w-1/3" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="h-28 bg-neutral-100 rounded-lg" />
                <div className="h-28 bg-neutral-100 rounded-lg" />
                <div className="h-28 bg-neutral-100 rounded-lg" />
                <div className="h-28 bg-neutral-100 rounded-lg" />
              </div>
              <div className="h-72 bg-neutral-100 rounded-lg" />
            </div>
          ) : (
            <>
              {active === 'dashboard' && (
                <DashboardPage
                  onNavigate={navigate}
                  onOpenCustomerModal={() => {
                    setEditingCustomer(null);
                    setCustomerModalOpen(true);
                  }}
                  onOpenOrderModal={(custId) => {
                    setEditingOrder(null);
                    setOrderDefaultCustomerId(custId);
                    setOrderModalOpen(true);
                  }}
                  onOpenPaymentModal={(custId) => {
                    setEditingPayment(null);
                    setPaymentDefaultCustomerId(custId);
                    setPaymentModalOpen(true);
                  }}
                  onOpenExpenseModal={() => {
                    setEditingExpense(null);
                    setExpenseModalOpen(true);
                  }}
                  onOpenCustomerDetail={openCustomerDetail}
                  onGenerateInvoiceForOrder={openGenerateInvoice}
                />
              )}

              {active === 'customers' && (
                <CustomersPage
                  selectedCustomerId={selectedCustomerId}
                  onSelectCustomer={setSelectedCustomerId}
                  onAddCustomer={() => {
                    setEditingCustomer(null);
                    setCustomerModalOpen(true);
                  }}
                  onEditCustomer={(c) => {
                    setEditingCustomer(c);
                    setCustomerModalOpen(true);
                  }}
                  onAddOrderForCustomer={(custId) => {
                    setEditingOrder(null);
                    setOrderDefaultCustomerId(custId);
                    setOrderModalOpen(true);
                  }}
                  onAddPaymentForCustomer={(custId) => {
                    setEditingPayment(null);
                    setPaymentDefaultCustomerId(custId);
                    setPaymentModalOpen(true);
                  }}
                  onGenerateInvoiceForCustomer={(custId) => openGenerateInvoice(custId)}
                />
              )}

              {active === 'orders' && (
                <OrdersPage
                  onAddOrder={() => {
                    setEditingOrder(null);
                    setOrderDefaultCustomerId(undefined);
                    setOrderModalOpen(true);
                  }}
                  onEditOrder={(o) => {
                    setEditingOrder(o);
                    setOrderModalOpen(true);
                  }}
                  onGenerateInvoice={(custId, ordId) => openGenerateInvoice(custId, ordId)}
                />
              )}

              {active === 'payments' && (
                <PaymentsPage
                  onAddPayment={(custId) => {
                    setEditingPayment(null);
                    setPaymentDefaultCustomerId(custId);
                    setPaymentModalOpen(true);
                  }}
                  onEditPayment={(p) => {
                    setEditingPayment(p);
                    setPaymentModalOpen(true);
                  }}
                  onOpenCustomerDetail={openCustomerDetail}
                />
              )}

              {active === 'weekly' && <WeeklyAccountsPage />}
              {active === 'monthly' && <MonthlyReportsPage />}
              {active === 'yearly' && <YearlyReportsPage />}
              {active === 'invoices' && (
                <InvoicesPage
                  prefill={invoicePrefill}
                  onClearPrefill={() => setInvoicePrefill(null)}
                />
              )}
              {active === 'expenses' && (
                <ExpensesPage
                  onAddExpense={() => {
                    setEditingExpense(null);
                    setExpenseModalOpen(true);
                  }}
                  onEditExpense={(e) => {
                    setEditingExpense(e);
                    setExpenseModalOpen(true);
                  }}
                />
              )}
              {active === 'analytics' && <AnalyticsPage />}
              {active === 'backup' && <BackupRestorePage />}
              {active === 'settings' && <SettingsPage />}
            </>
          )}
        </main>
      </div>

      {/* Shared Modals */}
      <CustomerModal
        open={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        editing={editingCustomer}
      />
      <OrderModal
        open={orderModalOpen}
        onClose={() => setOrderModalOpen(false)}
        editing={editingOrder}
        defaultCustomerId={orderDefaultCustomerId}
      />
      <PaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        editing={editingPayment}
        defaultCustomerId={paymentDefaultCustomerId}
      />
      <ExpenseModal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        editing={editingExpense}
      />
      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={navigate}
        onOpenCustomer={openCustomerDetail}
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm no-print">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-lg text-xs font-medium shadow-lg border ${
                t.tone === 'error'
                  ? 'bg-red-700 text-white border-red-800'
                  : 'bg-neutral-950 text-white border-neutral-800'
              }`}
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
                aria-label="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BusinessProvider>
        <WorkspaceShell />
      </BusinessProvider>
    </ErrorBoundary>
  );
}
