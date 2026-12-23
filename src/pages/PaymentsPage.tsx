import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit2,
  MessageCircle,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Payment, PAYMENT_METHODS, PaymentMethod } from '../types';
import { useBusiness } from '../context/BusinessContext';
import { downloadCsv } from '../lib/exports';
import {
  formatMoney,
  formatShortDate,
  normalizePhoneForWhatsApp,
} from '../lib/format';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  EmptyState,
  inputClass,
} from '../components/ui/Modal';

export function PaymentsPage({
  onAddPayment,
  onEditPayment,
  onOpenCustomerDetail,
}: {
  onAddPayment: (customerId?: string) => void;
  onEditPayment: (payment: Payment) => void;
  onOpenCustomerDetail: (customerId: string) => void;
}) {
  const { settings, customers, payments, orders, customerSummaries, deletePayment, notify } =
    useBusiness();
  const sym = settings.currencySymbol || 'Rs.';

  const [tab, setTab] = useState<'history' | 'reminders'>('history');
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<'All' | PaymentMethod>('All');
  const [customerFilter, setCustomerFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [deleting, setDeleting] = useState<Payment | null>(null);

  const orderMap = useMemo(() => new Map(orders.map((o) => [o.id, o])), [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (methodFilter !== 'All' && p.method !== methodFilter) return false;
      if (customerFilter !== 'all' && p.customerId !== customerFilter) return false;
      if (fromDate && p.paymentDate < fromDate) return false;
      if (toDate && p.paymentDate > toDate) return false;
      if (!q) return true;
      return (
        p.paymentNumber.toLowerCase().includes(q) ||
        p.customerName.toLowerCase().includes(q) ||
        p.reference.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q)
      );
    });
  }, [payments, search, methodFilter, customerFilter, fromDate, toDate]);

  const filteredSum = useMemo(
    () => filtered.reduce((s, p) => s + p.amount, 0),
    [filtered]
  );

  const reminders = useMemo(
    () =>
      Array.from(customerSummaries.values())
        .filter((s) => s.pendingBalance > 0)
        .sort((a, b) => Number(b.hasOverdue) - Number(a.hasOverdue) || b.pendingBalance - a.pendingBalance),
    [customerSummaries]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-950">
            Payments &amp; Accounting
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {payments.length} receipts · Total collected:{' '}
            <span className="font-mono text-emerald-700 font-medium">
              {formatMoney(payments.reduce((s, p) => s + p.amount, 0), sym)}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'MZ_HOSIERY_Payments.csv',
                ['Payment #', 'Date', 'Customer', 'Amount', 'Method', 'Reference', 'Advance', 'Notes'],
                filtered.map((p) => [
                  p.paymentNumber,
                  p.paymentDate,
                  p.customerName,
                  p.amount,
                  p.method,
                  p.reference,
                  p.isAdvance ? 'Yes' : 'No',
                  p.notes,
                ])
              )
            }
            className={btnSecondaryClass}
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button type="button" onClick={() => onAddPayment()} className={btnPrimaryClass}>
            <Plus className="w-4 h-4" />
            Add Payment
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
            tab === 'history' ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600 hover:text-neutral-950'
          }`}
        >
          Payment History ({payments.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('reminders')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
            tab === 'reminders' ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600 hover:text-neutral-950'
          }`}
        >
          Payment Reminders ({reminders.length})
        </button>
      </div>

      {tab === 'history' ? (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search receipt #, customer, reference…"
                className={`${inputClass} pl-9`}
              />
            </div>
            <select
              value={customerFilter}
              onChange={(e) => setCustomerFilter(e.target.value)}
              className={inputClass}
            >
              <option value="all">All Customers</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value as 'All' | PaymentMethod)}
              className={inputClass}
            >
              <option value="All">All Methods</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className={`${inputClass} text-xs`}
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className={`${inputClass} text-xs`}
              />
            </div>
          </div>

          {payments.length === 0 ? (
            <EmptyState
              title="No payments recorded yet"
              description="Record cash, bank transfer, JazzCash, or EasyPaisa payments to automatically update customer balances."
              actionLabel="Record First Payment"
              onAction={() => onAddPayment()}
            />
          ) : (
            <div className="border border-neutral-200 rounded-lg bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500 bg-neutral-50">
                      <th className="py-3 px-4 font-medium">Receipt #</th>
                      <th className="py-3 px-3 font-medium">Date</th>
                      <th className="py-3 px-3 font-medium">Customer</th>
                      <th className="py-3 px-3 font-medium">Method</th>
                      <th className="py-3 px-3 font-medium">Order / Ref</th>
                      <th className="py-3 px-3 font-medium text-right">Amount</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {filtered.map((p) => {
                      const ord = p.orderId ? orderMap.get(p.orderId) : undefined;
                      return (
                        <tr key={p.id} className="hover:bg-neutral-50/70">
                          <td className="py-3 px-4 font-mono text-xs font-medium whitespace-nowrap">
                            {p.paymentNumber}
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-neutral-600 whitespace-nowrap">
                            {formatShortDate(p.paymentDate)}
                          </td>
                          <td className="py-3 px-3">
                            <button
                              type="button"
                              onClick={() => onOpenCustomerDetail(p.customerId)}
                              className="font-medium text-neutral-950 hover:underline cursor-pointer"
                            >
                              {p.customerName}
                            </button>
                          </td>
                          <td className="py-3 px-3 text-xs whitespace-nowrap">
                            {p.method}
                            {p.isAdvance && (
                              <span className="text-neutral-500"> · Advance</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-xs text-neutral-600">
                            {[ord?.orderNumber, p.reference, p.notes]
                              .filter(Boolean)
                              .join(' · ') || '—'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                            {formatMoney(p.amount, sym)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditPayment(p)}
                                className="p-1.5 text-neutral-500 hover:text-neutral-950 rounded cursor-pointer"
                                title="Edit Payment"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleting(p)}
                                className="p-1.5 text-neutral-400 hover:text-red-700 rounded cursor-pointer"
                                title="Delete Payment"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="border-t border-neutral-200 bg-neutral-50 text-xs font-semibold">
                    <tr>
                      <td colSpan={5} className="py-3 px-4 text-neutral-700">
                        Filtered Total ({filtered.length} receipts)
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-700 tabular-nums">
                        {formatMoney(filteredSum, sym)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="border border-neutral-200 rounded-lg bg-white overflow-hidden">
          {reminders.length === 0 ? (
            <p className="p-8 text-center text-sm text-neutral-500">
              No customers have pending balances right now.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500 bg-neutral-50">
                    <th className="py-3 px-4 font-medium">Customer</th>
                    <th className="py-3 px-3 font-medium">Phone</th>
                    <th className="py-3 px-3 font-medium">Last Payment</th>
                    <th className="py-3 px-3 font-medium text-right">Total Pending</th>
                    <th className="py-3 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {reminders.map((r) => {
                    const waPhone = normalizePhoneForWhatsApp(r.customer.whatsapp || r.customer.phone);
                    const msg = encodeURIComponent(
                      `Assalam-o-Alaikum ${r.customer.name}, friendly payment reminder from ${settings.businessName}. Current pending balance: ${formatMoney(r.pendingBalance, sym)}. Thank you for your cooperation.`
                    );
                    return (
                      <tr key={r.customer.id} className="hover:bg-neutral-50/70">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => onOpenCustomerDetail(r.customer.id)}
                            className="text-left group cursor-pointer"
                          >
                            <p className="font-medium text-neutral-950 group-hover:underline">
                              {r.customer.name}
                            </p>
                            <p className="text-xs text-neutral-500">
                              {r.customer.customerCode}
                              {r.hasOverdue && (
                                <span className="text-red-700 font-medium"> · Overdue (15+ days)</span>
                              )}
                            </p>
                          </button>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-neutral-600">
                          {r.customer.phone || '—'}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-neutral-600">
                          {r.lastPaymentDate ? formatShortDate(r.lastPaymentDate) : 'No payments'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-red-700 tabular-nums">
                          {formatMoney(r.pendingBalance, sym)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onAddPayment(r.customer.id)}
                              className="px-2.5 py-1 text-xs font-medium bg-neutral-950 text-white rounded hover:bg-neutral-800 cursor-pointer"
                            >
                              Collect
                            </button>
                            {waPhone && (
                              <a
                                href={`https://wa.me/${waPhone}?text=${msg}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-neutral-300 rounded hover:bg-neutral-50"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                Remind
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Payment Record"
        message={
          deleting
            ? `Delete payment ${deleting.paymentNumber} (${formatMoney(deleting.amount, sym)}) from ${deleting.customerName}? Their pending balance will increase by this amount automatically.`
            : ''
        }
        onConfirm={() => {
          if (!deleting) return;
          void deletePayment(deleting.id).then(() => {
            notify(`Deleted payment ${deleting.paymentNumber}.`);
            setDeleting(null);
          });
        }}
      />
    </div>
  );
}
