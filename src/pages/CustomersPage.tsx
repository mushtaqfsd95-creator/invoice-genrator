import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Edit2,
  MessageCircle,
  Plus,
  Printer,
  Search,
  Trash2,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { Customer } from '../types';
import { useBusiness } from '../context/BusinessContext';
import { buildCustomerLedger } from '../lib/accounting';
import { downloadCsv, exportStatementPdf } from '../lib/exports';
import {
  currentMonthKey,
  currentYear,
  formatMoney,
  formatNumber,
  formatShortDate,
  monthName,
  normalizePhoneForWhatsApp,
  statusTextClass,
} from '../lib/format';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  EmptyState,
  inputClass,
} from '../components/ui/Modal';

export function CustomersPage({
  selectedCustomerId,
  onSelectCustomer,
  onAddCustomer,
  onEditCustomer,
  onAddOrderForCustomer,
  onAddPaymentForCustomer,
  onGenerateInvoiceForCustomer,
}: {
  selectedCustomerId: string | null;
  onSelectCustomer: (id: string | null) => void;
  onAddCustomer: () => void;
  onEditCustomer: (customer: Customer) => void;
  onAddOrderForCustomer: (customerId: string) => void;
  onAddPaymentForCustomer: (customerId: string) => void;
  onGenerateInvoiceForCustomer: (customerId: string) => void;
}) {
  const {
    settings,
    customers,
    orders,
    payments,
    customerSummaries,
    toggleCustomerActive,
    deleteCustomer,
    notify,
  } = useBusiness();
  const sym = settings.currencySymbol || 'Rs.';

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive' | 'pending' | 'settled'>('all');
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const [detailTab, setDetailTab] = useState<'ledger' | 'orders' | 'payments' | 'monthly' | 'yearly'>('ledger');
  const [statementMonth, setStatementMonth] = useState(currentMonthKey());
  const [statementYear, setStatementYear] = useState(String(currentYear()));

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      const s = customerSummaries.get(c.id);
      if (filter === 'active' && !c.isActive) return false;
      if (filter === 'inactive' && c.isActive) return false;
      if (filter === 'pending' && !(s && s.pendingBalance > 0)) return false;
      if (filter === 'settled' && s && s.pendingBalance > 0) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.businessName.toLowerCase().includes(q) ||
        c.customerCode.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
      );
    });
  }, [customers, customerSummaries, search, filter]);

  const selectedCustomer = useMemo(
    () => (selectedCustomerId ? customers.find((c) => c.id === selectedCustomerId) || null : null),
    [selectedCustomerId, customers]
  );

  // Individual Customer Account View
  if (selectedCustomer) {
    const summary = customerSummaries.get(selectedCustomer.id)!;
    const custOrders = orders.filter((o) => o.customerId === selectedCustomer.id);
    const custPayments = payments.filter((p) => p.customerId === selectedCustomer.id);
    const fullLedger = buildCustomerLedger(selectedCustomer, orders, payments);

    const monthStart = `${statementMonth}-01`;
    const [my, mm] = statementMonth.split('-').map(Number);
    const lastDay = new Date(my, mm, 0).getDate();
    const monthEnd = `${statementMonth}-${String(lastDay).padStart(2, '0')}`;
    const monthlyLedger = buildCustomerLedger(selectedCustomer, orders, payments, monthStart, monthEnd);

    const yearStart = `${statementYear}-01-01`;
    const yearEnd = `${statementYear}-12-31`;
    const yearlyLedger = buildCustomerLedger(selectedCustomer, orders, payments, yearStart, yearEnd);

    const waPhone = normalizePhoneForWhatsApp(selectedCustomer.whatsapp || selectedCustomer.phone);
    const waMsg = encodeURIComponent(
      `Assalam-o-Alaikum ${selectedCustomer.name}, statement summary from ${settings.businessName}:\nTotal Orders: ${formatMoney(summary.totalOrdersAmount, sym)}\nAdvance Payment: ${formatMoney(selectedCustomer.openingBalance, sym)}\nTotal Paid: ${formatMoney(summary.totalPaid, sym)}\nPending Balance: ${formatMoney(summary.pendingBalance, sym)}`
    );

    const exportCurrentPdf = () => {
      if (detailTab === 'monthly') {
        exportStatementPdf(
          'Monthly Statement',
          `${monthName(mm - 1)} ${my}`,
          selectedCustomer,
          monthlyLedger.entries,
          monthlyLedger,
          settings
        );
      } else if (detailTab === 'yearly') {
        exportStatementPdf(
          'Yearly Statement',
          `Year ${statementYear}`,
          selectedCustomer,
          yearlyLedger.entries,
          yearlyLedger,
          settings
        );
      } else {
        exportStatementPdf(
          'Account Ledger',
          'Complete History',
          selectedCustomer,
          fullLedger.entries,
          fullLedger,
          settings
        );
      }
      notify('Statement PDF downloaded.');
    };

    const activeLedger =
      detailTab === 'monthly'
        ? monthlyLedger
        : detailTab === 'yearly'
        ? yearlyLedger
        : fullLedger;

    return (
      <div className="space-y-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectCustomer(null)}
            className="inline-flex items-center gap-2 text-sm font-medium text-neutral-700 hover:text-neutral-950 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Customers
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onAddOrderForCustomer(selectedCustomer.id)}
              className={btnPrimaryClass}
            >
              <Plus className="w-4 h-4" />
              New Order
            </button>
            <button
              type="button"
              onClick={() => onAddPaymentForCustomer(selectedCustomer.id)}
              className={btnSecondaryClass}
            >
              <Wallet className="w-4 h-4" />
              Add Payment
            </button>
            <button
              type="button"
              onClick={() => onGenerateInvoiceForCustomer(selectedCustomer.id)}
              className={btnSecondaryClass}
            >
              Invoice
            </button>
            {waPhone && (
              <a
                href={`https://wa.me/${waPhone}?text=${waMsg}`}
                target="_blank"
                rel="noreferrer"
                className={btnSecondaryClass}
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </a>
            )}
            <button type="button" onClick={exportCurrentPdf} className={btnSecondaryClass}>
              <Download className="w-4 h-4" />
              PDF
            </button>
            <button type="button" onClick={() => window.print()} className={btnSecondaryClass}>
              <Printer className="w-4 h-4" />
              Print
            </button>
          </div>
        </div>

        {/* Account Header */}
        <div className="print-surface border border-neutral-200 rounded-lg p-6 bg-white">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-neutral-200 pb-5">
            <div>
              <p className="font-mono text-xs text-neutral-500">
                {selectedCustomer.customerCode}
                <span className="mx-2" aria-hidden="true">·</span>
                <span className={statusTextClass(selectedCustomer.isActive ? 'Active' : 'Inactive')}>
                  {selectedCustomer.isActive ? 'Active' : 'Inactive'}
                </span>
                {summary.hasOverdue && (
                  <>
                    <span className="mx-2 text-neutral-300" aria-hidden="true">·</span>
                    <span className="text-red-700 font-sans font-medium">Overdue Payment</span>
                  </>
                )}
              </p>
              <h1 className="font-display text-2xl font-bold text-neutral-950 mt-1">
                {selectedCustomer.name}
              </h1>
              {selectedCustomer.businessName && (
                <p className="text-sm font-medium text-neutral-700 mt-0.5">
                  {selectedCustomer.businessName}
                </p>
              )}
              <p className="text-xs text-neutral-500 mt-2">
                {[selectedCustomer.phone, selectedCustomer.city, selectedCustomer.address]
                  .filter(Boolean)
                  .join(' · ') || 'No contact details entered'}
              </p>
              {selectedCustomer.notes && (
                <p className="text-xs text-neutral-600 mt-2 max-w-2xl">{selectedCustomer.notes}</p>
              )}
            </div>
            <div className="no-print flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onEditCustomer(selectedCustomer)}
                className={btnSecondaryClass}
              >
                <Edit2 className="w-3.5 h-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => void toggleCustomerActive(selectedCustomer)}
                className={btnSecondaryClass}
              >
                {selectedCustomer.isActive ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-5 pt-5">
            <div>
              <p className="text-xs text-neutral-500">Total Orders</p>
              <p className="font-mono text-xl font-semibold text-neutral-950 tabular-nums mt-1">
                {formatNumber(summary.activeOrdersCount)}
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500">Advance Payment</p>
              <p className="font-mono text-xl font-semibold text-neutral-950 tabular-nums mt-1">
                {formatMoney(selectedCustomer.openingBalance, sym)}
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500">Total Amount</p>
              <p className="font-mono text-xl font-semibold text-neutral-950 tabular-nums mt-1">
                {formatMoney(summary.totalOrdersAmount, sym)}
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500">Total Paid</p>
              <p className="font-mono text-xl font-semibold text-emerald-700 tabular-nums mt-1">
                {formatMoney(summary.totalPaid, sym)}
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500">Total Pending</p>
              <p
                className={`font-mono text-xl font-semibold tabular-nums mt-1 ${
                  summary.pendingBalance > 0 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {formatMoney(summary.pendingBalance, sym)}
              </p>
            </div>
          </div>
        </div>

        {/* Account Tabs */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg overflow-x-auto max-w-full">
            {(
              [
                ['ledger', 'Account Ledger'],
                ['orders', `Orders (${custOrders.length})`],
                ['payments', `Payments (${custPayments.length})`],
                ['monthly', 'Monthly Statement'],
                ['yearly', 'Yearly Statement'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDetailTab(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  detailTab === key
                    ? 'bg-white text-neutral-950 shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-950'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {detailTab === 'monthly' && (
            <input
              type="month"
              value={statementMonth}
              onChange={(e) => setStatementMonth(e.target.value)}
              className="px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white font-mono"
            />
          )}
          {detailTab === 'yearly' && (
            <input
              type="number"
              min="2000"
              max="2100"
              value={statementYear}
              onChange={(e) => setStatementYear(e.target.value)}
              className="px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white font-mono w-24"
            />
          )}
        </div>

        {/* Tab Contents */}
        {(detailTab === 'ledger' || detailTab === 'monthly' || detailTab === 'yearly') && (
          <div className="print-surface border border-neutral-200 rounded-lg bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500 bg-neutral-50">
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-3 font-medium">Ref</th>
                    <th className="py-3 px-3 font-medium">Description</th>
                    <th className="py-3 px-3 font-medium text-right">Debit (Order)</th>
                    <th className="py-3 px-3 font-medium text-right">Credit (Paid)</th>
                    <th className="py-3 px-4 font-medium text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {activeLedger.entries.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-neutral-500">
                        No transactions in this period.
                      </td>
                    </tr>
                  ) : (
                    activeLedger.entries.map((e) => (
                      <tr key={e.id} className="hover:bg-neutral-50/70">
                        <td className="py-2.5 px-4 font-mono text-xs text-neutral-600 whitespace-nowrap">
                          {formatShortDate(e.date)}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs text-neutral-900 whitespace-nowrap">
                          {e.reference}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-neutral-700">{e.description}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          {e.debit > 0 ? formatMoney(e.debit, sym) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs text-emerald-700 tabular-nums whitespace-nowrap">
                          {e.credit > 0 ? formatMoney(e.credit, sym) : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                          {formatMoney(e.balance, sym)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="bg-neutral-50 border-t border-neutral-200 font-mono text-xs font-semibold">
                  <tr>
                    <td colSpan={3} className="py-3 px-4 text-neutral-700 font-sans">
                      Period Totals &amp; Closing Balance
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {formatMoney(activeLedger.totalDebit, sym)}
                    </td>
                    <td className="py-3 px-3 text-right text-emerald-700 tabular-nums">
                      {formatMoney(activeLedger.totalCredit, sym)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      {formatMoney(activeLedger.closingBalance, sym)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {detailTab === 'orders' && (
          <div className="border border-neutral-200 rounded-lg bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500 bg-neutral-50">
                    <th className="py-3 px-4 font-medium">Order #</th>
                    <th className="py-3 px-3 font-medium">Date</th>
                    <th className="py-3 px-3 font-medium">Products</th>
                    <th className="py-3 px-3 font-medium text-right">Qty</th>
                    <th className="py-3 px-3 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {custOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-neutral-500">
                        No orders yet for this customer.
                      </td>
                    </tr>
                  ) : (
                    custOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-neutral-50/70">
                        <td className="py-2.5 px-4 font-mono text-xs font-medium">{o.orderNumber}</td>
                        <td className="py-2.5 px-3 font-mono text-xs text-neutral-600 whitespace-nowrap">
                          {formatShortDate(o.orderDate)}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-neutral-700">
                          {o.items.map((i) => `${i.productName} (${i.quantity})`).join(', ')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                          {o.totalQuantity}
                        </td>
                        <td className={`py-2.5 px-3 text-xs font-medium ${statusTextClass(o.status)}`}>
                          {o.status}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                          {formatMoney(o.totalAmount, sym)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {detailTab === 'payments' && (
          <div className="border border-neutral-200 rounded-lg bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500 bg-neutral-50">
                    <th className="py-3 px-4 font-medium">Payment #</th>
                    <th className="py-3 px-3 font-medium">Date</th>
                    <th className="py-3 px-3 font-medium">Method</th>
                    <th className="py-3 px-3 font-medium">Reference / Notes</th>
                    <th className="py-3 px-4 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {custPayments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-neutral-500">
                        No payments recorded yet.
                      </td>
                    </tr>
                  ) : (
                    custPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-neutral-50/70">
                        <td className="py-2.5 px-4 font-mono text-xs font-medium">{p.paymentNumber}</td>
                        <td className="py-2.5 px-3 font-mono text-xs text-neutral-600 whitespace-nowrap">
                          {formatShortDate(p.paymentDate)}
                        </td>
                        <td className="py-2.5 px-3 text-xs">
                          {p.method}
                          {p.isAdvance ? ' · Advance' : ''}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-neutral-600">
                          {[p.reference, p.notes].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                          {formatMoney(p.amount, sym)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-950">
            Customers / Parties
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {customers.length} total accounts · click any customer to view ledger and statements
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'MZ_HOSIERY_Customers.csv',
                ['ID', 'Name', 'Business', 'Phone', 'City', 'Orders Total', 'Paid', 'Pending', 'Status'],
                filteredCustomers.map((c) => {
                  const s = customerSummaries.get(c.id);
                  return [
                    c.customerCode,
                    c.name,
                    c.businessName,
                    c.phone,
                    c.city,
                    s?.totalOrdersAmount ?? 0,
                    s?.totalPaid ?? 0,
                    s?.pendingBalance ?? c.openingBalance,
                    c.isActive ? 'Active' : 'Inactive',
                  ];
                })
              )
            }
            className={btnSecondaryClass}
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button type="button" onClick={onAddCustomer} className={btnPrimaryClass}>
            <UserPlus className="w-4 h-4" />
            Add Customer
          </button>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, ID, city…"
            className={`${inputClass} pl-9`}
          />
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg overflow-x-auto max-w-full">
          {(
            [
              ['all', 'All'],
              ['active', 'Active'],
              ['pending', 'Pending Balance'],
              ['settled', 'Settled'],
              ['inactive', 'Inactive'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                filter === key ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {customers.length === 0 ? (
        <EmptyState
          title="No customers added yet"
          description="Register your first wholesale buyer, sports club, or shop party to start recording orders and payments."
          actionLabel="Add First Customer"
          onAction={onAddCustomer}
        />
      ) : (
        <div className="border border-neutral-200 rounded-lg bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500 bg-neutral-50">
                  <th className="py-3 px-4 font-medium">ID</th>
                  <th className="py-3 px-3 font-medium">Customer / Business</th>
                  <th className="py-3 px-3 font-medium">Phone / City</th>
                  <th className="py-3 px-3 font-medium text-right">Orders</th>
                  <th className="py-3 px-3 font-medium text-right">Paid</th>
                  <th className="py-3 px-3 font-medium text-right">Pending</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-neutral-500">
                      No customers match your current filter.
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((c) => {
                    const s = customerSummaries.get(c.id);
                    const pending = s?.pendingBalance ?? c.openingBalance;
                    return (
                      <tr key={c.id} className="hover:bg-neutral-50/70">
                        <td className="py-3 px-4 font-mono text-xs text-neutral-600 whitespace-nowrap">
                          {c.customerCode}
                        </td>
                        <td className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() => onSelectCustomer(c.id)}
                            className="text-left group cursor-pointer"
                          >
                            <p className="font-medium text-neutral-950 group-hover:underline">
                              {c.name}
                            </p>
                            {c.businessName && (
                              <p className="text-xs text-neutral-500">{c.businessName}</p>
                            )}
                          </button>
                        </td>
                        <td className="py-3 px-3 text-xs text-neutral-600 whitespace-nowrap">
                          <p className="font-mono">{c.phone || '—'}</p>
                          <p className="text-neutral-500">{c.city || ''}</p>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          {formatMoney(s?.totalOrdersAmount ?? 0, sym)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-emerald-700 tabular-nums whitespace-nowrap">
                          {formatMoney(s?.totalPaid ?? 0, sym)}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                            pending > 0 ? 'text-red-700' : 'text-neutral-950'
                          }`}
                        >
                          {formatMoney(pending, sym)}
                        </td>
                        <td className={`py-3 px-3 text-xs font-medium whitespace-nowrap ${statusTextClass(c.isActive ? 'Active' : 'Inactive')}`}>
                          {c.isActive ? 'Active' : 'Inactive'}
                          {s?.hasOverdue ? ' · Overdue' : ''}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSelectCustomer(c.id)}
                              className="px-2 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-100 rounded cursor-pointer"
                            >
                              Account
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditCustomer(c)}
                              className="p-1.5 text-neutral-500 hover:text-neutral-950 rounded cursor-pointer"
                              aria-label="Edit customer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(c)}
                              className="p-1.5 text-neutral-400 hover:text-red-700 rounded cursor-pointer"
                              aria-label="Delete customer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Customer Account"
        message={
          deleting
            ? `Are you sure you want to delete ${deleting.name} (${deleting.customerCode})? Existing orders/payments will remain in archives, so only delete unused accounts.`
            : ''
        }
        onConfirm={() => {
          if (!deleting) return;
          void deleteCustomer(deleting.id).then(() => {
            notify(`Deleted customer ${deleting.name}.`);
            setDeleting(null);
          });
        }}
      />
    </div>
  );
}
