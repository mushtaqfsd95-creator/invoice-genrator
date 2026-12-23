import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Printer } from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import { buildCustomerLedger } from '../lib/accounting';
import { exportReportSummaryPdf, exportStatementPdf } from '../lib/exports';
import {
  addDaysIso,
  endOfWeekIso,
  formatMoney,
  formatNumber,
  formatShortDate,
  startOfWeekIso,
  statusTextClass,
} from '../lib/format';
import { btnSecondaryClass, inputClass } from '../components/ui/Modal';

export function WeeklyAccountsPage() {
  const { settings, customers, orders, payments, expenses, notify } = useBusiness();
  const sym = settings.currencySymbol || 'Rs.';

  const [weekStart, setWeekStart] = useState(startOfWeekIso());
  const [weekEnd, setWeekEnd] = useState(endOfWeekIso(startOfWeekIso()));
  const [customerId, setCustomerId] = useState('all');

  const shiftWeek = (deltaDays: number) => {
    const nextStart = addDaysIso(weekStart, deltaDays);
    setWeekStart(nextStart);
    setWeekEnd(addDaysIso(nextStart, 6));
  };

  const selectedCustomer = useMemo(
    () => (customerId === 'all' ? null : customers.find((c) => c.id === customerId) || null),
    [customerId, customers]
  );

  const periodOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status !== 'Cancelled' &&
          o.orderDate >= weekStart &&
          o.orderDate <= weekEnd &&
          (customerId === 'all' || o.customerId === customerId)
      ),
    [orders, weekStart, weekEnd, customerId]
  );

  const periodPayments = useMemo(
    () =>
      payments.filter(
        (p) =>
          p.paymentDate >= weekStart &&
          p.paymentDate <= weekEnd &&
          (customerId === 'all' || p.customerId === customerId)
      ),
    [payments, weekStart, weekEnd, customerId]
  );

  const periodExpenses = useMemo(
    () =>
      customerId === 'all'
        ? expenses.filter((e) => e.expenseDate >= weekStart && e.expenseDate <= weekEnd)
        : [],
    [expenses, weekStart, weekEnd, customerId]
  );

  const totalQty = periodOrders.reduce((s, o) => s + o.totalQuantity, 0);
  const totalOrderAmount = periodOrders.reduce((s, o) => s + o.totalAmount, 0);
  const totalPaid = periodPayments.reduce((s, p) => s + p.amount, 0);
  const totalExp = periodExpenses.reduce((s, e) => s + e.amount, 0);

  // Per-customer weekly balance
  const customerLedger = useMemo(() => {
    if (!selectedCustomer) return null;
    return buildCustomerLedger(selectedCustomer, orders, payments, weekStart, weekEnd);
  }, [selectedCustomer, orders, payments, weekStart, weekEnd]);

  // Entire business weekly breakdown by customer
  const partyRows = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; code: string; qty: number; orders: number; paid: number; remaining: number }
    >();
    for (const c of customers) {
      const ledger = buildCustomerLedger(c, orders, payments, weekStart, weekEnd);
      const qty = periodOrders
        .filter((o) => o.customerId === c.id)
        .reduce((s, o) => s + o.totalQuantity, 0);
      if (ledger.totalDebit > 0 || ledger.totalCredit > 0 || ledger.closingBalance !== 0) {
        map.set(c.id, {
          id: c.id,
          name: c.name,
          code: c.customerCode,
          qty,
          orders: ledger.totalDebit,
          paid: ledger.totalCredit,
          remaining: ledger.closingBalance,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.orders - a.orders || b.remaining - a.remaining);
  }, [customers, orders, payments, periodOrders, weekStart, weekEnd]);

  const totalBusinessClosingBalance = partyRows.reduce((s, r) => s + r.remaining, 0);

  const handleExportPdf = () => {
    const label = `${formatShortDate(weekStart)} to ${formatShortDate(weekEnd)}`;
    if (selectedCustomer && customerLedger) {
      exportStatementPdf(
        'Weekly Statement',
        label,
        selectedCustomer,
        customerLedger.entries,
        customerLedger,
        settings
      );
    } else {
      exportReportSummaryPdf(
        'Weekly Business Account',
        label,
        [
          { label: 'Total Quantity', value: `${formatNumber(totalQty)} pcs` },
          { label: 'Weekly Orders', value: formatMoney(totalOrderAmount, sym) },
          { label: 'Payments Received', value: formatMoney(totalPaid, sym) },
          { label: 'Closing Balance', value: formatMoney(totalBusinessClosingBalance, sym) },
        ],
        ['Party', 'ID', 'Qty', 'Order Amount', 'Paid', 'Closing Balance'],
        partyRows.map((r) => [
          r.name,
          r.code,
          r.qty,
          formatMoney(r.orders, sym),
          formatMoney(r.paid, sym),
          formatMoney(r.remaining, sym),
        ]),
        settings,
        `MZ_HOSIERY_Weekly_${weekStart}_${weekEnd}`
      );
    }
    notify('Weekly report PDF downloaded.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-950">
            Weekly Accounts
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {formatShortDate(weekStart)} — {formatShortDate(weekEnd)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleExportPdf} className={btnSecondaryClass}>
            <Download className="w-4 h-4" />
            Export PDF
          </button>
          <button type="button" onClick={() => window.print()} className={btnSecondaryClass}>
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="no-print grid sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end border border-neutral-200 rounded-lg p-4 bg-neutral-50/70">
        <div>
          <label className="block text-xs font-medium text-neutral-600 mb-1">
            Customer / Scope
          </label>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className={inputClass}
          >
            <option value="all">Entire Business Summary</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.customerCode})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-600 mb-1">
            Week Starting Date
          </label>
          <input
            type="date"
            value={weekStart}
            onChange={(e) => setWeekStart(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-600 mb-1">
            Week Ending Date
          </label>
          <input
            type="date"
            value={weekEnd}
            onChange={(e) => setWeekEnd(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftWeek(-7)}
            className={`${btnSecondaryClass} flex-1 px-2.5`}
          >
            <ChevronLeft className="w-4 h-4" />
            Prev
          </button>
          <button
            type="button"
            onClick={() => {
              const s = startOfWeekIso();
              setWeekStart(s);
              setWeekEnd(endOfWeekIso(s));
            }}
            className={`${btnSecondaryClass} px-3`}
          >
            This Week
          </button>
          <button
            type="button"
            onClick={() => shiftWeek(7)}
            className={`${btnSecondaryClass} flex-1 px-2.5`}
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="print-surface grid grid-cols-2 md:grid-cols-5 border border-neutral-200 rounded-lg divide-y divide-x divide-neutral-200 bg-white overflow-hidden">
        <div className="p-4">
          <p className="text-xs text-neutral-500">Products / Orders</p>
          <p className="font-mono text-xl font-semibold text-neutral-950 tabular-nums mt-1">
            {periodOrders.length} orders
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">Total Quantity</p>
          <p className="font-mono text-xl font-semibold text-neutral-950 tabular-nums mt-1">
            {formatNumber(totalQty)} pcs
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">Total Order Amount</p>
          <p className="font-mono text-xl font-semibold text-neutral-950 tabular-nums mt-1">
            {formatMoney(totalOrderAmount, sym)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">Payments Received</p>
          <p className="font-mono text-xl font-semibold text-emerald-700 tabular-nums mt-1">
            {formatMoney(totalPaid, sym)}
          </p>
        </div>
        <div className="p-4 col-span-2 md:col-span-1">
          <p className="text-xs text-neutral-500">
            {selectedCustomer ? 'Closing Balance' : 'Total Closing Balance'}
          </p>
          <p
            className={`font-mono text-xl font-semibold tabular-nums mt-1 ${
              (customerLedger ? customerLedger.closingBalance : totalBusinessClosingBalance) > 0
                ? 'text-red-700'
                : 'text-neutral-950'
            }`}
          >
            {formatMoney(
              customerLedger ? customerLedger.closingBalance : totalBusinessClosingBalance,
              sym
            )}
          </p>
        </div>
      </div>

      {/* Customer-specific Ledger OR Business Party Breakdown */}
      {selectedCustomer && customerLedger ? (
        <div className="print-surface border border-neutral-200 rounded-lg bg-white overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-200 bg-neutral-50">
            <h2 className="font-display text-sm font-semibold text-neutral-950">
              Weekly Statement — {selectedCustomer.name} ({selectedCustomer.customerCode})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                  <th className="py-2.5 px-4 font-medium">Date</th>
                  <th className="py-2.5 px-3 font-medium">Ref</th>
                  <th className="py-2.5 px-3 font-medium">Details</th>
                  <th className="py-2.5 px-3 font-medium text-right">Order (Debit)</th>
                  <th className="py-2.5 px-3 font-medium text-right">Paid (Credit)</th>
                  <th className="py-2.5 px-4 font-medium text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {customerLedger.entries.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2.5 px-4 font-mono text-xs text-neutral-600 whitespace-nowrap">
                      {formatShortDate(e.date)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs">{e.reference}</td>
                    <td className="py-2.5 px-3 text-xs text-neutral-700">{e.description}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                      {e.debit > 0 ? formatMoney(e.debit, sym) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-emerald-700 tabular-nums">
                      {e.credit > 0 ? formatMoney(e.credit, sym) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatMoney(e.balance, sym)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="print-surface border border-neutral-200 rounded-lg bg-white overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200 bg-neutral-50">
            <h2 className="font-display text-sm font-semibold text-neutral-950">
              Party-wise Weekly Summary
            </h2>
            {totalExp > 0 && (
              <span className="text-xs text-neutral-600">
                Weekly Expenses: <span className="font-mono font-medium">{formatMoney(totalExp, sym)}</span>
              </span>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                  <th className="py-2.5 px-4 font-medium">Customer</th>
                  <th className="py-2.5 px-3 font-medium text-right">Weekly Qty</th>
                  <th className="py-2.5 px-3 font-medium text-right">Weekly Orders</th>
                  <th className="py-2.5 px-3 font-medium text-right">Weekly Paid</th>
                  <th className="py-2.5 px-4 font-medium text-right">Closing Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {partyRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-neutral-500">
                      No activity recorded during this week.
                    </td>
                  </tr>
                ) : (
                  partyRows.map((r) => (
                    <tr key={r.id} className="hover:bg-neutral-50/70">
                      <td className="py-2.5 px-4">
                        <span className="font-medium text-neutral-950">{r.name}</span>
                        <span className="font-mono text-xs text-neutral-500 ml-2">{r.code}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                        {formatNumber(r.qty)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                        {formatMoney(r.orders, sym)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-emerald-700 tabular-nums">
                        {formatMoney(r.paid, sym)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums ${
                          r.remaining > 0 ? 'text-red-700' : 'text-neutral-950'
                        }`}
                      >
                        {formatMoney(r.remaining, sym)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Itemized Weekly Orders */}
      <div className="print-surface border border-neutral-200 rounded-lg bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 bg-neutral-50">
          <h2 className="font-display text-sm font-semibold text-neutral-950">
            Orders Manufactured / Placed This Week ({periodOrders.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                <th className="py-2.5 px-4 font-medium">Order #</th>
                <th className="py-2.5 px-3 font-medium">Date</th>
                <th className="py-2.5 px-3 font-medium">Customer</th>
                <th className="py-2.5 px-3 font-medium">Products</th>
                <th className="py-2.5 px-3 font-medium text-right">Qty</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {periodOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-neutral-500">
                    No orders in this date range.
                  </td>
                </tr>
              ) : (
                periodOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-2.5 px-4 font-mono text-xs">{o.orderNumber}</td>
                    <td className="py-2.5 px-3 font-mono text-xs text-neutral-600 whitespace-nowrap">
                      {formatShortDate(o.orderDate)}
                    </td>
                    <td className="py-2.5 px-3 font-medium">{o.customerName}</td>
                    <td className="py-2.5 px-3 text-xs text-neutral-600">
                      {o.items.map((i) => `${i.productName} (${i.quantity}×${i.rate})`).join(', ')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                      {o.totalQuantity}
                    </td>
                    <td className={`py-2.5 px-3 text-xs font-medium ${statusTextClass(o.status)}`}>
                      {o.status}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatMoney(o.totalAmount, sym)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
