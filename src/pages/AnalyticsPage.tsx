import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ORDER_STATUSES, PAYMENT_METHODS } from '../types';
import { useBusiness } from '../context/BusinessContext';
import {
  currentYear,
  formatMoney,
  formatNumber,
  shortMonthName,
} from '../lib/format';

export function AnalyticsPage() {
  const { settings, orders, payments, expenses, customerSummaries, totals } = useBusiness();
  const sym = settings.currencySymbol || 'Rs.';
  const yearStr = String(currentYear());

  const monthlyTrend = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const mk = `${yearStr}-${String(idx + 1).padStart(2, '0')}`;
      const sales = orders
        .filter((o) => o.status !== 'Cancelled' && o.orderDate.startsWith(mk))
        .reduce((s, o) => s + o.totalAmount, 0);
      const exp = expenses
        .filter((e) => e.expenseDate.startsWith(mk))
        .reduce((s, e) => s + e.amount, 0);
      return {
        month: shortMonthName(idx),
        sales,
        expenses: exp,
        profit: sales - exp,
      };
    });
  }, [orders, expenses, yearStr]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const o of orders) {
      if (o.status === 'Cancelled') continue;
      for (const item of o.items) {
        const key = item.productName.trim().toLowerCase();
        const prev = map.get(key) || { name: item.productName.trim(), qty: 0, revenue: 0 };
        prev.qty += item.quantity;
        prev.revenue += item.total;
        map.set(key, prev);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);
  }, [orders]);

  const topCustomers = useMemo(() => {
    return Array.from(customerSummaries.values())
      .sort((a, b) => b.totalOrdersAmount - a.totalOrdersAmount)
      .slice(0, 8);
  }, [customerSummaries]);

  const methodDistribution = useMemo(() => {
    return PAYMENT_METHODS.map((m) => ({
      method: m,
      amount: payments.filter((p) => p.method === m).reduce((s, p) => s + p.amount, 0),
    })).filter((x) => x.amount > 0);
  }, [payments]);

  const statusBreakdown = useMemo(() => {
    return ORDER_STATUSES.map((st) => ({
      status: st,
      count: orders.filter((o) => o.status === st).length,
      value: orders.filter((o) => o.status === st).reduce((s, o) => s + o.totalAmount, 0),
    }));
  }, [orders]);

  const avgOrderValue = totals.activeOrders > 0 ? totals.totalSales / totals.activeOrders : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-950">
          Business Analytics
        </h1>
        <p className="text-sm text-neutral-500 mt-0.5">
          All figures derived strictly from entered orders, payments, and expenses
        </p>
      </div>

      {/* Key Ratios */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-neutral-200 rounded-lg divide-y divide-x divide-neutral-200 bg-white overflow-hidden">
        <div className="p-5">
          <p className="text-xs text-neutral-500">Collection Rate</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 tabular-nums mt-1">
            {totals.collectionRate}%
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-neutral-500">Average Order Value</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 tabular-nums mt-1">
            {formatMoney(avgOrderValue, sym)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-neutral-500">Profit Margin (Sales − Exp)</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 tabular-nums mt-1">
            {totals.totalSales > 0
              ? `${Math.round((totals.netProfit / totals.totalSales) * 100)}%`
              : '0%'}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-neutral-500">Active Parties</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 tabular-nums mt-1">
            {totals.activeCustomers} / {totals.totalCustomers}
          </p>
        </div>
      </div>

      {/* Revenue vs Expense vs Profit Trend */}
      <section className="border border-neutral-200 rounded-lg p-5 bg-white">
        <h2 className="font-display text-base font-semibold text-neutral-950 mb-4">
          Revenue, Expenses &amp; Net Profit Trend ({yearStr})
        </h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthlyTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fontSize: 11, fill: '#737373' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
              />
              <Tooltip formatter={(v: unknown) => formatMoney(Number(v), sym)} />
              <Line type="monotone" dataKey="sales" name="Sales" stroke="#0a0a0a" strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="expenses" name="Expenses" stroke="#a3a3a3" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 2 }} />
              <Line type="monotone" dataKey="profit" name="Net Profit" stroke="#15803d" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Top Products */}
        <section className="border border-neutral-200 rounded-lg p-5 bg-white">
          <h2 className="font-display text-base font-semibold text-neutral-950 mb-4">
            Top Products by Revenue
          </h2>
          {topProducts.length === 0 ? (
            <p className="text-sm text-neutral-500 py-8 text-center">No order items yet.</p>
          ) : (
            <div className="space-y-3">
              {topProducts.map((p) => {
                const pct = topProducts[0].revenue > 0 ? Math.round((p.revenue / topProducts[0].revenue) * 100) : 0;
                return (
                  <div key={p.name}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-neutral-950">
                        {p.name}{' '}
                        <span className="text-neutral-500 font-normal">({formatNumber(p.qty)} pcs)</span>
                      </span>
                      <span className="font-mono tabular-nums font-medium">
                        {formatMoney(p.revenue, sym)}
                      </span>
                    </div>
                    <div className="h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                      <div className="h-full bg-neutral-950 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Payment Method Breakdown */}
        <section className="border border-neutral-200 rounded-lg p-5 bg-white">
          <h2 className="font-display text-base font-semibold text-neutral-950 mb-4">
            Payment Method Distribution
          </h2>
          {methodDistribution.length === 0 ? (
            <p className="text-sm text-neutral-500 py-8 text-center">No payments recorded yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={methodDistribution} layout="vertical" margin={{ left: 20, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: '#737373' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                  />
                  <YAxis
                    type="category"
                    dataKey="method"
                    tick={{ fontSize: 11, fill: '#262626' }}
                    axisLine={false}
                    tickLine={false}
                    width={90}
                  />
                  <Tooltip formatter={(v: unknown) => formatMoney(Number(v), sym)} />
                  <Bar dataKey="amount" name="Received" fill="#0a0a0a" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Top Customers */}
        <section className="border border-neutral-200 rounded-lg bg-white overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-200 bg-neutral-50">
            <h2 className="font-display text-sm font-semibold text-neutral-950">
              Top Customers by Order Volume
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                  <th className="py-2.5 px-4 font-medium">Customer</th>
                  <th className="py-2.5 px-3 font-medium text-right">Sales</th>
                  <th className="py-2.5 px-4 font-medium text-right">Pending</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {topCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-neutral-500">
                      No customers yet.
                    </td>
                  </tr>
                ) : (
                  topCustomers.map((s) => (
                    <tr key={s.customer.id}>
                      <td className="py-2.5 px-4 font-medium">{s.customer.name}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                        {formatMoney(s.totalOrdersAmount, sym)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono text-xs tabular-nums font-medium ${
                          s.pendingBalance > 0 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatMoney(s.pendingBalance, sym)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Order Status Breakdown */}
        <section className="border border-neutral-200 rounded-lg bg-white overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-200 bg-neutral-50">
            <h2 className="font-display text-sm font-semibold text-neutral-950">
              Order Status Breakdown
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium text-right">Count</th>
                  <th className="py-2.5 px-4 font-medium text-right">Total Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {statusBreakdown.map((s) => (
                  <tr key={s.status}>
                    <td className="py-2.5 px-4 font-medium">{s.status}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">{s.count}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                      {formatMoney(s.value, sym)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
