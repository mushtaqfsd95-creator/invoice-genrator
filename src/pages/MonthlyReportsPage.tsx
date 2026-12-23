import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import { downloadCsv, exportReportSummaryPdf } from '../lib/exports';
import {
  currentMonthKey,
  formatMoney,
  formatNumber,
  monthName,
} from '../lib/format';
import { btnSecondaryClass, inputClass } from '../components/ui/Modal';

export function MonthlyReportsPage() {
  const { settings, customers, orders, payments, expenses, notify } = useBusiness();
  const sym = settings.currencySymbol || 'Rs.';

  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [yr, mo] = monthKey.split('-').map(Number);
  const periodLabel = `${monthName(mo - 1)} ${yr}`;
  const daysInMonth = new Date(yr, mo, 0).getDate();

  const data = useMemo(() => {
    const mOrders = orders.filter(
      (o) => o.status !== 'Cancelled' && o.orderDate.startsWith(monthKey)
    );
    const mPayments = payments.filter((p) => p.paymentDate.startsWith(monthKey));
    const mExpenses = expenses.filter((e) => e.expenseDate.startsWith(monthKey));

    const sales = mOrders.reduce((s, o) => s + o.totalAmount, 0);
    const qty = mOrders.reduce((s, o) => s + o.totalQuantity, 0);
    const paid = mPayments.reduce((s, p) => s + p.amount, 0);
    const spent = mExpenses.reduce((s, e) => s + e.amount, 0);
    const costEntered = mOrders.reduce((s, o) => s + (o.totalCost || 0), 0);

    const dailySeries = Array.from({ length: daysInMonth }, (_, i) => {
      const day = String(i + 1).padStart(2, '0');
      const iso = `${monthKey}-${day}`;
      return {
        day,
        sales: mOrders.filter((o) => o.orderDate === iso).reduce((s, o) => s + o.totalAmount, 0),
        collected: mPayments.filter((p) => p.paymentDate === iso).reduce((s, p) => s + p.amount, 0),
      };
    });

    const customerRows = customers
      .map((c) => {
        const cSales = mOrders
          .filter((o) => o.customerId === c.id)
          .reduce((s, o) => s + o.totalAmount, 0);
        const cOrdersCount = mOrders.filter((o) => o.customerId === c.id).length;
        const cPaid = mPayments
          .filter((p) => p.customerId === c.id)
          .reduce((s, p) => s + p.amount, 0);
        return {
          id: c.id,
          code: c.customerCode,
          name: c.name,
          ordersCount: cOrdersCount,
          sales: cSales,
          paid: cPaid,
          netChange: cSales - cPaid,
        };
      })
      .filter((r) => r.sales > 0 || r.paid > 0)
      .sort((a, b) => b.sales - a.sales || b.paid - a.paid);

    return {
      mOrders,
      mPayments,
      mExpenses,
      sales,
      qty,
      paid,
      spent,
      outstandingMonth: sales - paid,
      profit: sales - spent,
      grossMargin: costEntered > 0 ? sales - costEntered : null,
      dailySeries,
      customerRows,
    };
  }, [orders, payments, expenses, customers, monthKey, daysInMonth]);

  const handleExportPdf = () => {
    exportReportSummaryPdf(
      'Monthly Business Report',
      periodLabel,
      [
        { label: 'Monthly Sales', value: formatMoney(data.sales, sym) },
        { label: 'Payments Collected', value: formatMoney(data.paid, sym) },
        { label: 'Expenses', value: formatMoney(data.spent, sym) },
        { label: 'Net Profit', value: formatMoney(data.profit, sym) },
      ],
      ['Customer', 'ID', 'Orders', 'Monthly Sales', 'Monthly Paid', 'Net Due Change'],
      data.customerRows.map((r) => [
        r.name,
        r.code,
        r.ordersCount,
        formatMoney(r.sales, sym),
        formatMoney(r.paid, sym),
        formatMoney(r.netChange, sym),
      ]),
      settings,
      `MZ_HOSIERY_Monthly_Report_${monthKey}`
    );
    notify('Monthly report PDF downloaded.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-950">
            Monthly Reports
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">{periodLabel}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className={`${inputClass} w-auto font-mono`}
          />
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `MZ_HOSIERY_Monthly_${monthKey}.csv`,
                ['ID', 'Customer', 'Orders', 'Sales', 'Paid', 'Net Change'],
                data.customerRows.map((r) => [
                  r.code,
                  r.name,
                  r.ordersCount,
                  r.sales,
                  r.paid,
                  r.netChange,
                ])
              )
            }
            className={btnSecondaryClass}
          >
            <Download className="w-4 h-4" />
            CSV
          </button>
          <button type="button" onClick={handleExportPdf} className={btnSecondaryClass}>
            <Download className="w-4 h-4" />
            PDF
          </button>
          <button type="button" onClick={() => window.print()} className={btnSecondaryClass}>
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="print-surface grid grid-cols-2 lg:grid-cols-6 border border-neutral-200 rounded-lg divide-y divide-x divide-neutral-200 bg-white overflow-hidden">
        <div className="p-4">
          <p className="text-xs text-neutral-500">Monthly Sales</p>
          <p className="font-mono text-lg font-semibold text-neutral-950 tabular-nums mt-1">
            {formatMoney(data.sales, sym)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">Orders / Qty</p>
          <p className="font-mono text-lg font-semibold text-neutral-950 tabular-nums mt-1">
            {data.mOrders.length} · {formatNumber(data.qty)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">Payments Received</p>
          <p className="font-mono text-lg font-semibold text-emerald-700 tabular-nums mt-1">
            {formatMoney(data.paid, sym)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">Month Balance Delta</p>
          <p
            className={`font-mono text-lg font-semibold tabular-nums mt-1 ${
              data.outstandingMonth > 0 ? 'text-red-700' : 'text-neutral-950'
            }`}
          >
            {formatMoney(data.outstandingMonth, sym)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">Monthly Expenses</p>
          <p className="font-mono text-lg font-semibold text-neutral-950 tabular-nums mt-1">
            {formatMoney(data.spent, sym)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">Net Profit</p>
          <p
            className={`font-mono text-lg font-semibold tabular-nums mt-1 ${
              data.profit < 0 ? 'text-red-700' : 'text-neutral-950'
            }`}
          >
            {formatMoney(data.profit, sym)}
          </p>
        </div>
      </div>

      {/* Daily Chart */}
      <section className="no-print border border-neutral-200 rounded-lg p-5 bg-white">
        <h2 className="font-display text-base font-semibold text-neutral-950 mb-4">
          Daily Sales vs Collections — {periodLabel}
        </h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.dailySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#737373' }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fontSize: 11, fill: '#737373' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
              />
              <Tooltip formatter={(v: unknown) => formatMoney(Number(v), sym)} />
              <Bar dataKey="sales" name="Sales" fill="#0a0a0a" radius={[2, 2, 0, 0]} />
              <Bar dataKey="collected" name="Collected" fill="#a3a3a3" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Customer-wise Monthly Breakdown */}
      <section className="print-surface border border-neutral-200 rounded-lg bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 bg-neutral-50 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-neutral-950">
            Customer-wise Monthly Sales &amp; Payments
          </h2>
          {data.grossMargin !== null && (
            <span className="text-xs text-neutral-600">
              Gross Margin (entered costs): <span className="font-mono font-medium">{formatMoney(data.grossMargin, sym)}</span>
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                <th className="py-2.5 px-4 font-medium">Customer</th>
                <th className="py-2.5 px-3 font-medium text-right">Orders</th>
                <th className="py-2.5 px-3 font-medium text-right">Sales</th>
                <th className="py-2.5 px-3 font-medium text-right">Paid</th>
                <th className="py-2.5 px-4 font-medium text-right">Month Net Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {data.customerRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-neutral-500">
                    No customer activity in {periodLabel}.
                  </td>
                </tr>
              ) : (
                data.customerRows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-4">
                      <span className="font-medium text-neutral-950">{r.name}</span>
                      <span className="font-mono text-xs text-neutral-500 ml-2">{r.code}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                      {r.ordersCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                      {formatMoney(r.sales, sym)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-emerald-700 tabular-nums">
                      {formatMoney(r.paid, sym)}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums ${
                        r.netChange > 0 ? 'text-red-700' : 'text-neutral-950'
                      }`}
                    >
                      {formatMoney(r.netChange, sym)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
