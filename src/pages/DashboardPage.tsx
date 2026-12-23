import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  FileText,
  MessageCircle,
  Plus,
  Receipt,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { NavSection } from '../types';
import { useBusiness } from '../context/BusinessContext';
import {
  currentMonthKey,
  currentYear,
  endOfWeekIso,
  formatMoney,
  formatNumber,
  formatShortDate,
  normalizePhoneForWhatsApp,
  shortMonthName,
  startOfWeekIso,
  statusTextClass,
  todayIso,
} from '../lib/format';
import { btnPrimaryClass, btnSecondaryClass, EmptyState } from '../components/ui/Modal';

export function DashboardPage({
  onNavigate,
  onOpenCustomerModal,
  onOpenOrderModal,
  onOpenPaymentModal,
  onOpenExpenseModal,
  onOpenCustomerDetail,
  onGenerateInvoiceForOrder,
}: {
  onNavigate: (section: NavSection) => void;
  onOpenCustomerModal: () => void;
  onOpenOrderModal: (customerId?: string) => void;
  onOpenPaymentModal: (customerId?: string) => void;
  onOpenExpenseModal: () => void;
  onOpenCustomerDetail: (customerId: string) => void;
  onGenerateInvoiceForOrder: (customerId?: string, orderId?: string) => void;
}) {
  const {
    settings,
    customers,
    orders,
    payments,
    expenses,
    customerSummaries,
    totals,
    loadingData,
    loadSampleData,
  } = useBusiness();

  const sym = settings.currencySymbol || 'Rs.';
  const today = todayIso();
  const weekStart = startOfWeekIso(today);
  const weekEnd = endOfWeekIso(weekStart);
  const monthKey = currentMonthKey();
  const yearStr = String(currentYear());

  const periodSales = useMemo(() => {
    const active = orders.filter((o) => o.status !== 'Cancelled');
    return {
      today: active.filter((o) => o.orderDate === today).reduce((s, o) => s + o.totalAmount, 0),
      week: active
        .filter((o) => o.orderDate >= weekStart && o.orderDate <= weekEnd)
        .reduce((s, o) => s + o.totalAmount, 0),
      month: active
        .filter((o) => o.orderDate.startsWith(monthKey))
        .reduce((s, o) => s + o.totalAmount, 0),
      year: active
        .filter((o) => o.orderDate.startsWith(yearStr))
        .reduce((s, o) => s + o.totalAmount, 0),
    };
  }, [orders, today, weekStart, weekEnd, monthKey, yearStr]);

  const monthlySeries = useMemo(() => {
    const yr = currentYear();
    return Array.from({ length: 12 }, (_, idx) => {
      const mk = `${yr}-${String(idx + 1).padStart(2, '0')}`;
      const sales = orders
        .filter((o) => o.status !== 'Cancelled' && o.orderDate.startsWith(mk))
        .reduce((s, o) => s + o.totalAmount, 0);
      const collected = payments
        .filter((p) => p.paymentDate.startsWith(mk))
        .reduce((s, p) => s + p.amount, 0);
      const spent = expenses
        .filter((e) => e.expenseDate.startsWith(mk))
        .reduce((s, e) => s + e.amount, 0);
      return {
        month: shortMonthName(idx),
        sales,
        collected,
        expenses: spent,
        profit: sales - spent,
      };
    });
  }, [orders, payments, expenses]);

  const pendingCustomers = useMemo(() => {
    return Array.from(customerSummaries.values())
      .filter((s) => s.pendingBalance > 0)
      .sort((a, b) => b.pendingBalance - a.pendingBalance)
      .slice(0, 6);
  }, [customerSummaries]);

  const recentOrders = useMemo(() => orders.slice(0, 6), [orders]);

  const recentTransactions = useMemo(() => {
    type Tx = {
      id: string;
      date: string;
      type: 'Order' | 'Payment' | 'Expense';
      title: string;
      sub: string;
      amount: number;
      sign: '+' | '-';
    };
    const all: Tx[] = [
      ...orders
        .filter((o) => o.status !== 'Cancelled')
        .map((o) => ({
          id: `o_${o.id}`,
          date: o.orderDate,
          type: 'Order' as const,
          title: `${o.orderNumber} · ${o.customerName}`,
          sub: `${o.totalQuantity} pcs · ${o.status}`,
          amount: o.totalAmount,
          sign: '+' as const,
        })),
      ...payments.map((p) => ({
        id: `p_${p.id}`,
        date: p.paymentDate,
        type: 'Payment' as const,
        title: `${p.paymentNumber} · ${p.customerName}`,
        sub: p.method,
        amount: p.amount,
        sign: '+' as const,
      })),
      ...expenses.map((e) => ({
        id: `e_${e.id}`,
        date: e.expenseDate,
        type: 'Expense' as const,
        title: e.title,
        sub: e.category,
        amount: e.amount,
        sign: '-' as const,
      })),
    ];
    return all.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  }, [orders, payments, expenses]);

  const thisMonthStats = monthlySeries[new Date().getMonth()] || {
    sales: 0,
    collected: 0,
    expenses: 0,
    profit: 0,
  };

  if (!loadingData && customers.length === 0 && orders.length === 0 && expenses.length === 0) {
    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 pb-6">
          <div>
            <p className="text-xs font-medium text-neutral-500">
              {settings.tagline || 'Sportswear & Clothing Manufacturing'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-neutral-950 mt-1">
              {settings.businessName || 'MZ HOSIERY'}
            </h1>
          </div>
          <button type="button" onClick={onOpenCustomerModal} className={btnPrimaryClass}>
            <UserPlus className="w-4 h-4" />
            Add First Customer
          </button>
        </div>

        <EmptyState
          title="Welcome to MZ HOSIERY Business Management"
          description="Start by adding your first customer or party account to create orders, generate black-and-white invoices, track payments, and monitor yearly profit. You can also load a small set of sample records to explore every report right away."
          actionLabel="Add First Customer"
          onAction={onOpenCustomerModal}
          secondaryLabel="Load Sample Data"
          onSecondaryAction={() => void loadSampleData()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Masthead & Quick Actions */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5 border-b border-neutral-200 pb-6">
        <div>
          <p className="text-xs font-medium text-neutral-500">
            {settings.tagline || 'Sportswear & Clothing Manufacturing'}
            <span className="mx-2 text-neutral-300" aria-hidden="true">·</span>
            {formatShortDate(today)}
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-neutral-950 mt-1">
            {settings.businessName || 'MZ HOSIERY'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onOpenCustomerModal} className={btnSecondaryClass}>
            <UserPlus className="w-4 h-4" />
            Add Customer
          </button>
          <button type="button" onClick={() => onOpenOrderModal()} className={btnPrimaryClass}>
            <Plus className="w-4 h-4" />
            New Order
          </button>
          <button
            type="button"
            onClick={() => onGenerateInvoiceForOrder()}
            className={btnSecondaryClass}
          >
            <FileText className="w-4 h-4" />
            Generate Invoice
          </button>
          <button type="button" onClick={() => onOpenPaymentModal()} className={btnSecondaryClass}>
            <Wallet className="w-4 h-4" />
            Add Payment
          </button>
          <button type="button" onClick={onOpenExpenseModal} className={btnSecondaryClass}>
            <Receipt className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Primary KPI Grid — clean hairline divisions, zero nested cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-neutral-200 rounded-lg divide-y divide-x divide-neutral-200 overflow-hidden bg-white">
        <div className="p-5">
          <p className="text-xs text-neutral-500">Total Business Sales</p>
          <p className="font-mono text-2xl font-semibold text-neutral-950 tabular-nums mt-2">
            {formatMoney(totals.totalSales, sym)}
          </p>
          <p className="text-xs text-neutral-500 mt-1">
            {formatNumber(totals.activeOrders)} active orders
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-neutral-500">Total Amount Received</p>
          <p className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums mt-2">
            {formatMoney(totals.totalReceived, sym)}
          </p>
          <p className="text-xs text-neutral-500 mt-1">
            {totals.collectionRate}% collection rate
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-neutral-500">Pending Payments</p>
          <p
            className={`font-mono text-2xl font-semibold tabular-nums mt-2 ${
              totals.totalOutstanding > 0 ? 'text-red-700' : 'text-neutral-950'
            }`}
          >
            {formatMoney(totals.totalOutstanding, sym)}
          </p>
          <p className="text-xs text-neutral-500 mt-1">
            {pendingCustomers.length} parties with balance
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-neutral-500">Net Profit (Sales − Expenses)</p>
          <p
            className={`font-mono text-2xl font-semibold tabular-nums mt-2 ${
              totals.netProfit < 0 ? 'text-red-700' : 'text-neutral-950'
            }`}
          >
            {formatMoney(totals.netProfit, sym)}
          </p>
          <p className="text-xs text-neutral-500 mt-1">
            {totals.grossMarginEntered !== null
              ? `Gross margin (entered costs): ${formatMoney(totals.grossMarginEntered, sym)}`
              : 'Enter unit costs on orders for margin'}
          </p>
        </div>
      </div>

      {/* Secondary KPI strip + Sales period overview */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-4 border-b border-neutral-200 pb-6">
        <div>
          <p className="text-xs text-neutral-500">Customers</p>
          <p className="font-mono text-lg font-semibold text-neutral-950 tabular-nums mt-1">
            {formatNumber(totals.totalCustomers)}
          </p>
        </div>
        <div>
          <p className="text-xs text-neutral-500">Total Orders</p>
          <p className="font-mono text-lg font-semibold text-neutral-950 tabular-nums mt-1">
            {formatNumber(totals.totalOrders)}
          </p>
        </div>
        <div>
          <p className="text-xs text-neutral-500">Total Expenses</p>
          <p className="font-mono text-lg font-semibold text-neutral-950 tabular-nums mt-1">
            {formatMoney(totals.totalExpenses, sym)}
          </p>
        </div>
        <div className="lg:border-l lg:border-neutral-200 lg:pl-4">
          <p className="text-xs text-neutral-500">Today&apos;s Sales</p>
          <p className="font-mono text-lg font-semibold text-neutral-950 tabular-nums mt-1">
            {formatMoney(periodSales.today, sym)}
          </p>
        </div>
        <div>
          <p className="text-xs text-neutral-500">This Week</p>
          <p className="font-mono text-lg font-semibold text-neutral-950 tabular-nums mt-1">
            {formatMoney(periodSales.week, sym)}
          </p>
        </div>
        <div>
          <p className="text-xs text-neutral-500">This Month</p>
          <p className="font-mono text-lg font-semibold text-neutral-950 tabular-nums mt-1">
            {formatMoney(periodSales.month, sym)}
          </p>
        </div>
        <div>
          <p className="text-xs text-neutral-500">This Year</p>
          <p className="font-mono text-lg font-semibold text-neutral-950 tabular-nums mt-1">
            {formatMoney(periodSales.year, sym)}
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="border border-neutral-200 rounded-lg p-5 bg-white">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-neutral-950">
                Sales Performance ({yearStr})
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Monthly non-cancelled orders vs expenses
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('monthly')}
              className="text-xs font-medium text-neutral-700 hover:text-neutral-950 inline-flex items-center gap-1 cursor-pointer"
            >
              Monthly report
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#737373' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                />
                <Tooltip
                  formatter={(value: unknown) => formatMoney(Number(value), sym)}
                  contentStyle={{
                    borderRadius: 6,
                    border: '1px solid #e5e5e5',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  name="Sales"
                  stroke="#0a0a0a"
                  strokeWidth={2}
                  fill="#0a0a0a"
                  fillOpacity={0.08}
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  name="Expenses"
                  stroke="#737373"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="border border-neutral-200 rounded-lg p-5 bg-white">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-neutral-950">
                Payment Collections ({yearStr})
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Orders billed vs payments received by month
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="text-xs font-medium text-neutral-700 hover:text-neutral-950 inline-flex items-center gap-1 cursor-pointer"
            >
              View payments
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#737373' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                />
                <Tooltip
                  formatter={(value: unknown) => formatMoney(Number(value), sym)}
                  contentStyle={{
                    borderRadius: 6,
                    border: '1px solid #e5e5e5',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="sales" name="Billed Sales" fill="#d4d4d4" radius={[3, 3, 0, 0]} />
                <Bar dataKey="collected" name="Collected" fill="#0a0a0a" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Monthly Business Performance Snapshot */}
      <section className="border border-neutral-200 rounded-lg p-5 bg-neutral-50/60">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-base font-semibold text-neutral-950">
            Current Month Performance Summary
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('yearly')}
            className="text-xs font-medium text-neutral-700 hover:text-neutral-950 inline-flex items-center gap-1 cursor-pointer"
          >
            Open yearly report
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          <div>
            <p className="text-xs text-neutral-500">Monthly Sales</p>
            <p className="font-mono text-xl font-semibold text-neutral-950 tabular-nums mt-1">
              {formatMoney(thisMonthStats.sales, sym)}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500">Monthly Collected</p>
            <p className="font-mono text-xl font-semibold text-emerald-700 tabular-nums mt-1">
              {formatMoney(thisMonthStats.collected, sym)}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500">Monthly Expenses</p>
            <p className="font-mono text-xl font-semibold text-neutral-950 tabular-nums mt-1">
              {formatMoney(thisMonthStats.expenses, sym)}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500">Monthly Net Profit</p>
            <p
              className={`font-mono text-xl font-semibold tabular-nums mt-1 ${
                thisMonthStats.profit < 0 ? 'text-red-700' : 'text-neutral-950'
              }`}
            >
              {formatMoney(thisMonthStats.profit, sym)}
            </p>
          </div>
        </div>
      </section>

      {/* Pending Payments & Recent Orders */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="border border-neutral-200 rounded-lg bg-white overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200">
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Customers with Pending Payments
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="text-xs font-medium text-neutral-700 hover:text-neutral-950 cursor-pointer"
            >
              All parties
            </button>
          </div>
          {pendingCustomers.length === 0 ? (
            <p className="p-6 text-sm text-neutral-500">
              All customer accounts are settled.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500 bg-neutral-50/70">
                    <th className="py-2.5 px-5 font-medium">Customer</th>
                    <th className="py-2.5 px-3 font-medium text-right">Pending</th>
                    <th className="py-2.5 px-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {pendingCustomers.map((s) => {
                    const waPhone = normalizePhoneForWhatsApp(s.customer.whatsapp || s.customer.phone);
                    const reminderText = encodeURIComponent(
                      `Assalam-o-Alaikum ${s.customer.name}, gentle reminder from ${settings.businessName}: your current pending balance is ${formatMoney(s.pendingBalance, sym)}. Thank you.`
                    );
                    return (
                      <tr key={s.customer.id} className="hover:bg-neutral-50/70">
                        <td className="py-3 px-5">
                          <button
                            type="button"
                            onClick={() => onOpenCustomerDetail(s.customer.id)}
                            className="text-left cursor-pointer group"
                          >
                            <p className="font-medium text-neutral-950 group-hover:underline">
                              {s.customer.name}
                            </p>
                            <p className="text-xs text-neutral-500">
                              {s.customer.customerCode}
                              {s.hasOverdue && (
                                <span className="text-red-700 font-medium"> · Overdue</span>
                              )}
                            </p>
                          </button>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-red-700 tabular-nums whitespace-nowrap">
                          {formatMoney(s.pendingBalance, sym)}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenPaymentModal(s.customer.id)}
                              className="text-xs font-medium text-neutral-950 hover:underline cursor-pointer"
                            >
                              Collect
                            </button>
                            {waPhone && (
                              <a
                                href={`https://wa.me/${waPhone}?text=${reminderText}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-neutral-500 hover:text-neutral-950 p-1"
                                title="Send WhatsApp Reminder"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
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
        </section>

        <section className="border border-neutral-200 rounded-lg bg-white overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200">
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Recent Orders
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="text-xs font-medium text-neutral-700 hover:text-neutral-950 cursor-pointer"
            >
              All orders
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <p className="p-6 text-sm text-neutral-500">No orders created yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500 bg-neutral-50/70">
                    <th className="py-2.5 px-5 font-medium">Order</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-5 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {recentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-neutral-50/70">
                      <td className="py-3 px-5">
                        <p className="font-medium text-neutral-950">
                          <span className="font-mono text-xs mr-1.5">{o.orderNumber}</span>
                          {o.customerName}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {formatShortDate(o.orderDate)} · {o.totalQuantity} pcs
                        </p>
                      </td>
                      <td className={`py-3 px-3 text-xs font-medium whitespace-nowrap ${statusTextClass(o.status)}`}>
                        {o.status}
                      </td>
                      <td className="py-3 px-5 text-right font-mono font-medium text-neutral-950 tabular-nums whitespace-nowrap">
                        {formatMoney(o.totalAmount, sym)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Recent Transactions Feed */}
      <section className="border border-neutral-200 rounded-lg bg-white overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200">
          <h2 className="font-display text-base font-semibold text-neutral-950">
            Recent Transactions
          </h2>
          <span className="text-xs text-neutral-500">Orders, payments, and expenses</span>
        </div>
        {recentTransactions.length === 0 ? (
          <p className="p-6 text-sm text-neutral-500">No transactions yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500 bg-neutral-50/70">
                  <th className="py-2.5 px-5 font-medium">Date</th>
                  <th className="py-2.5 px-3 font-medium">Type</th>
                  <th className="py-2.5 px-3 font-medium">Description</th>
                  <th className="py-2.5 px-5 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-neutral-50/70">
                    <td className="py-2.5 px-5 font-mono text-xs text-neutral-600 whitespace-nowrap">
                      {formatShortDate(tx.date)}
                    </td>
                    <td className="py-2.5 px-3 text-xs font-medium text-neutral-700 whitespace-nowrap">
                      {tx.type}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-medium text-neutral-950">{tx.title}</span>
                      <span className="text-xs text-neutral-500 ml-2">{tx.sub}</span>
                    </td>
                    <td
                      className={`py-2.5 px-5 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                        tx.type === 'Expense'
                          ? 'text-red-700'
                          : tx.type === 'Payment'
                          ? 'text-emerald-700'
                          : 'text-neutral-950'
                      }`}
                    >
                      {tx.type === 'Expense' ? '- ' : ''}
                      {formatMoney(tx.amount, sym)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
