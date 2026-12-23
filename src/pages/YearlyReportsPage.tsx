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
  currentYear,
  formatMoney,
  formatNumber,
  monthName,
  shortMonthName,
} from '../lib/format';
import { btnSecondaryClass, inputClass } from '../components/ui/Modal';

export function YearlyReportsPage() {
  const { settings, customers, orders, payments, expenses, notify } = useBusiness();
  const sym = settings.currencySymbol || 'Rs.';
  const [year, setYear] = useState(currentYear());
  const yearStr = String(year);

  const report = useMemo(() => {
    const yOrders = orders.filter(
      (o) => o.status !== 'Cancelled' && o.orderDate.startsWith(yearStr)
    );
    const yPayments = payments.filter((p) => p.paymentDate.startsWith(yearStr));
    const yExpenses = expenses.filter((e) => e.expenseDate.startsWith(yearStr));

    const months = Array.from({ length: 12 }, (_, idx) => {
      const mk = `${yearStr}-${String(idx + 1).padStart(2, '0')}`;
      const sales = yOrders.filter((o) => o.orderDate.startsWith(mk)).reduce((s, o) => s + o.totalAmount, 0);
      const orderCount = yOrders.filter((o) => o.orderDate.startsWith(mk)).length;
      const paid = yPayments.filter((p) => p.paymentDate.startsWith(mk)).reduce((s, p) => s + p.amount, 0);
      const exp = yExpenses.filter((e) => e.expenseDate.startsWith(mk)).reduce((s, e) => s + e.amount, 0);
      return {
        month: monthName(idx),
        short: shortMonthName(idx),
        orderCount,
        sales,
        paid,
        outstanding: sales - paid,
        expenses: exp,
        profit: sales - exp,
      };
    });

    const totalSales = yOrders.reduce((s, o) => s + o.totalAmount, 0);
    const totalQty = yOrders.reduce((s, o) => s + o.totalQuantity, 0);
    const totalPaid = yPayments.reduce((s, p) => s + p.amount, 0);
    const totalExpenses = yExpenses.reduce((s, e) => s + e.amount, 0);
    const totalCostEntered = yOrders.reduce((s, o) => s + (o.totalCost || 0), 0);

    const customerRows = customers
      .map((c) => {
        const cSales = yOrders.filter((o) => o.customerId === c.id).reduce((s, o) => s + o.totalAmount, 0);
        const cQty = yOrders.filter((o) => o.customerId === c.id).reduce((s, o) => s + o.totalQuantity, 0);
        const cPaid = yPayments.filter((p) => p.customerId === c.id).reduce((s, p) => s + p.amount, 0);
        return {
          id: c.id,
          code: c.customerCode,
          name: c.name,
          qty: cQty,
          sales: cSales,
          paid: cPaid,
          balanceDelta: cSales - cPaid,
        };
      })
      .filter((r) => r.sales > 0 || r.paid > 0)
      .sort((a, b) => b.sales - a.sales);

    return {
      months,
      totalOrders: yOrders.length,
      totalQty,
      totalSales,
      totalPaid,
      totalOutstandingDelta: totalSales - totalPaid,
      totalExpenses,
      netProfit: totalSales - totalExpenses,
      grossMargin: totalCostEntered > 0 ? totalSales - totalCostEntered : null,
      customerRows,
    };
  }, [orders, payments, expenses, customers, yearStr]);

  const handleExportPdf = () => {
    exportReportSummaryPdf(
      'Annual Financial Report',
      `Year ${yearStr}`,
      [
        { label: 'Annual Sales', value: formatMoney(report.totalSales, sym) },
        { label: 'Annual Payments', value: formatMoney(report.totalPaid, sym) },
        { label: 'Annual Expenses', value: formatMoney(report.totalExpenses, sym) },
        { label: 'Annual Net Profit', value: formatMoney(report.netProfit, sym) },
      ],
      ['Month', 'Orders', 'Sales', 'Payments', 'Expenses', 'Profit'],
      report.months.map((m) => [
        m.month,
        m.orderCount,
        formatMoney(m.sales, sym),
        formatMoney(m.paid, sym),
        formatMoney(m.expenses, sym),
        formatMoney(m.profit, sym),
      ]),
      settings,
      `MZ_HOSIERY_Yearly_Report_${yearStr}`
    );
    notify('Yearly report PDF downloaded.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-950">
            Yearly Reports
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">Annual financial overview for {yearStr}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            min="2000"
            max="2100"
            value={year}
            onChange={(e) => setYear(Number(e.target.value) || currentYear())}
            className={`${inputClass} w-28 font-mono`}
          />
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `MZ_HOSIERY_Yearly_${yearStr}.csv`,
                ['Month', 'Orders', 'Sales', 'Payments', 'Expenses', 'Profit'],
                report.months.map((m) => [m.month, m.orderCount, m.sales, m.paid, m.expenses, m.profit])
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

      {/* Annual KPIs */}
      <div className="print-surface grid grid-cols-2 lg:grid-cols-6 border border-neutral-200 rounded-lg divide-y divide-x divide-neutral-200 bg-white overflow-hidden">
        <div className="p-4">
          <p className="text-xs text-neutral-500">Annual Sales</p>
          <p className="font-mono text-lg font-semibold tabular-nums mt-1">
            {formatMoney(report.totalSales, sym)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">Annual Orders</p>
          <p className="font-mono text-lg font-semibold tabular-nums mt-1">
            {report.totalOrders} · {formatNumber(report.totalQty)} pcs
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">Annual Payments</p>
          <p className="font-mono text-lg font-semibold text-emerald-700 tabular-nums mt-1">
            {formatMoney(report.totalPaid, sym)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">Year Due Delta</p>
          <p
            className={`font-mono text-lg font-semibold tabular-nums mt-1 ${
              report.totalOutstandingDelta > 0 ? 'text-red-700' : 'text-neutral-950'
            }`}
          >
            {formatMoney(report.totalOutstandingDelta, sym)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">Annual Expenses</p>
          <p className="font-mono text-lg font-semibold tabular-nums mt-1">
            {formatMoney(report.totalExpenses, sym)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">Annual Profit</p>
          <p
            className={`font-mono text-lg font-semibold tabular-nums mt-1 ${
              report.netProfit < 0 ? 'text-red-700' : 'text-neutral-950'
            }`}
          >
            {formatMoney(report.netProfit, sym)}
          </p>
        </div>
      </div>

      {/* Chart */}
      <section className="no-print border border-neutral-200 rounded-lg p-5 bg-white">
        <h2 className="font-display text-base font-semibold text-neutral-950 mb-4">
          12-Month Revenue, Expenses &amp; Collections ({yearStr})
        </h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={report.months}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" vertical={false} />
              <XAxis dataKey="short" tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fontSize: 11, fill: '#737373' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
              />
              <Tooltip formatter={(v: unknown) => formatMoney(Number(v), sym)} />
              <Bar dataKey="sales" name="Sales" fill="#0a0a0a" radius={[2, 2, 0, 0]} />
              <Bar dataKey="paid" name="Payments" fill="#737373" radius={[2, 2, 0, 0]} />
              <Bar dataKey="expenses" name="Expenses" fill="#d4d4d4" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 12-Month Breakdown Table */}
      <section className="print-surface border border-neutral-200 rounded-lg bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 bg-neutral-50">
          <h2 className="font-display text-sm font-semibold text-neutral-950">
            Month-by-Month Summary ({yearStr})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                <th className="py-2.5 px-4 font-medium">Month</th>
                <th className="py-2.5 px-3 font-medium text-right">Orders</th>
                <th className="py-2.5 px-3 font-medium text-right">Sales</th>
                <th className="py-2.5 px-3 font-medium text-right">Payments</th>
                <th className="py-2.5 px-3 font-medium text-right">Expenses</th>
                <th className="py-2.5 px-4 font-medium text-right">Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {report.months.map((m) => (
                <tr key={m.month} className="hover:bg-neutral-50/70">
                  <td className="py-2.5 px-4 font-medium text-neutral-950">{m.month}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">{m.orderCount}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                    {formatMoney(m.sales, sym)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-xs text-emerald-700 tabular-nums">
                    {formatMoney(m.paid, sym)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                    {formatMoney(m.expenses, sym)}
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums ${
                      m.profit < 0 ? 'text-red-700' : 'text-neutral-950'
                    }`}
                  >
                    {formatMoney(m.profit, sym)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Customer-wise Yearly Statements */}
      <section className="print-surface border border-neutral-200 rounded-lg bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 bg-neutral-50 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-neutral-950">
            Customer-wise Yearly Statements ({yearStr})
          </h2>
          {report.grossMargin !== null && (
            <span className="text-xs text-neutral-600">
              Gross Margin (entered costs): <span className="font-mono font-medium">{formatMoney(report.grossMargin, sym)}</span>
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                <th className="py-2.5 px-4 font-medium">Customer</th>
                <th className="py-2.5 px-3 font-medium text-right">Qty</th>
                <th className="py-2.5 px-3 font-medium text-right">Annual Sales</th>
                <th className="py-2.5 px-3 font-medium text-right">Annual Paid</th>
                <th className="py-2.5 px-4 font-medium text-right">Year Balance Delta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {report.customerRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-neutral-500">
                    No customer transactions in {yearStr}.
                  </td>
                </tr>
              ) : (
                report.customerRows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-4">
                      <span className="font-medium text-neutral-950">{r.name}</span>
                      <span className="font-mono text-xs text-neutral-500 ml-2">{r.code}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                      {formatNumber(r.qty)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                      {formatMoney(r.sales, sym)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-emerald-700 tabular-nums">
                      {formatMoney(r.paid, sym)}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums ${
                        r.balanceDelta > 0 ? 'text-red-700' : 'text-neutral-950'
                      }`}
                    >
                      {formatMoney(r.balanceDelta, sym)}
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
