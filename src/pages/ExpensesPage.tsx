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
import { Download, Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { Expense, EXPENSE_CATEGORIES, ExpenseCategory } from '../types';
import { useBusiness } from '../context/BusinessContext';
import { downloadCsv } from '../lib/exports';
import {
  currentMonthKey,
  currentYear,
  endOfWeekIso,
  formatMoney,
  formatShortDate,
  startOfWeekIso,
  todayIso,
} from '../lib/format';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  EmptyState,
  inputClass,
} from '../components/ui/Modal';

export function ExpensesPage({
  onAddExpense,
  onEditExpense,
}: {
  onAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
}) {
  const { settings, expenses, totals, deleteExpense, notify } = useBusiness();
  const sym = settings.currencySymbol || 'Rs.';

  const [period, setPeriod] = useState<'all' | 'daily' | 'weekly' | 'monthly' | 'yearly'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ExpenseCategory>('All');
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState<Expense | null>(null);

  const today = todayIso();
  const weekStart = startOfWeekIso(today);
  const weekEnd = endOfWeekIso(weekStart);
  const monthKey = currentMonthKey();
  const yearStr = String(currentYear());

  const periodTotals = useMemo(
    () => ({
      daily: expenses.filter((e) => e.expenseDate === today).reduce((s, e) => s + e.amount, 0),
      weekly: expenses
        .filter((e) => e.expenseDate >= weekStart && e.expenseDate <= weekEnd)
        .reduce((s, e) => s + e.amount, 0),
      monthly: expenses
        .filter((e) => e.expenseDate.startsWith(monthKey))
        .reduce((s, e) => s + e.amount, 0),
      yearly: expenses
        .filter((e) => e.expenseDate.startsWith(yearStr))
        .reduce((s, e) => s + e.amount, 0),
    }),
    [expenses, today, weekStart, weekEnd, monthKey, yearStr]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (period === 'daily' && e.expenseDate !== today) return false;
      if (period === 'weekly' && (e.expenseDate < weekStart || e.expenseDate > weekEnd)) return false;
      if (period === 'monthly' && !e.expenseDate.startsWith(monthKey)) return false;
      if (period === 'yearly' && !e.expenseDate.startsWith(yearStr)) return false;
      if (categoryFilter !== 'All' && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q)
      );
    });
  }, [expenses, period, categoryFilter, search, today, weekStart, weekEnd, monthKey, yearStr]);

  const categoryBreakdown = useMemo(() => {
    return EXPENSE_CATEGORIES.map((cat) => ({
      category: cat.replace(' Expenses', ''),
      amount: filtered.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0),
    })).filter((c) => c.amount > 0);
  }, [filtered]);

  const filteredSum = filtered.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-950">
            Expenses
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Track fabric, labour, electricity, transport, printing, packaging, and rent
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'MZ_HOSIERY_Expenses.csv',
                ['Date', 'Title', 'Category', 'Amount', 'Method', 'Description'],
                filtered.map((e) => [e.expenseDate, e.title, e.category, e.amount, e.method, e.description])
              )
            }
            className={btnSecondaryClass}
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button type="button" onClick={onAddExpense} className={btnPrimaryClass}>
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Period summary strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 border border-neutral-200 rounded-lg divide-y divide-x divide-neutral-200 bg-white overflow-hidden">
        <div className="p-4">
          <p className="text-xs text-neutral-500">Today</p>
          <p className="font-mono text-lg font-semibold tabular-nums mt-1">
            {formatMoney(periodTotals.daily, sym)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">This Week</p>
          <p className="font-mono text-lg font-semibold tabular-nums mt-1">
            {formatMoney(periodTotals.weekly, sym)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">This Month</p>
          <p className="font-mono text-lg font-semibold tabular-nums mt-1">
            {formatMoney(periodTotals.monthly, sym)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-neutral-500">This Year</p>
          <p className="font-mono text-lg font-semibold tabular-nums mt-1">
            {formatMoney(periodTotals.yearly, sym)}
          </p>
        </div>
        <div className="p-4 col-span-2 md:col-span-1">
          <p className="text-xs text-neutral-500">Net Profit (All-Time)</p>
          <p
            className={`font-mono text-lg font-semibold tabular-nums mt-1 ${
              totals.netProfit < 0 ? 'text-red-700' : 'text-neutral-950'
            }`}
          >
            {formatMoney(totals.netProfit, sym)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg overflow-x-auto max-w-full">
          {(
            [
              ['all', 'All Time'],
              ['daily', 'Daily'],
              ['weekly', 'Weekly'],
              ['monthly', 'Monthly'],
              ['yearly', 'Yearly'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                period === key ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search expenses…"
              className={`${inputClass} pl-9 w-52`}
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | ExpenseCategory)}
            className={`${inputClass} w-auto`}
          >
            <option value="All">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {categoryBreakdown.length > 0 && (
        <section className="border border-neutral-200 rounded-lg p-5 bg-white">
          <h2 className="font-display text-sm font-semibold text-neutral-950 mb-4">
            Breakdown by Category ({formatMoney(filteredSum, sym)})
          </h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryBreakdown} layout="vertical" margin={{ left: 20, right: 20 }}>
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
                  dataKey="category"
                  tick={{ fontSize: 11, fill: '#262626' }}
                  axisLine={false}
                  tickLine={false}
                  width={95}
                />
                <Tooltip formatter={(v: unknown) => formatMoney(Number(v), sym)} />
                <Bar dataKey="amount" name="Amount" fill="#0a0a0a" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {expenses.length === 0 ? (
        <EmptyState
          title="No expenses recorded yet"
          description="Log fabric purchases, labour payouts, electricity bills, transport, printing, packaging, and rent to compute accurate net profit."
          actionLabel="Add First Expense"
          onAction={onAddExpense}
        />
      ) : (
        <div className="border border-neutral-200 rounded-lg bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500 bg-neutral-50">
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-3 font-medium">Expense Title</th>
                  <th className="py-3 px-3 font-medium">Category</th>
                  <th className="py-3 px-3 font-medium">Method</th>
                  <th className="py-3 px-3 font-medium text-right">Amount</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-neutral-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-neutral-600 whitespace-nowrap">
                      {formatShortDate(e.expenseDate)}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-neutral-950">{e.title}</p>
                      {e.description && (
                        <p className="text-xs text-neutral-500">{e.description}</p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-neutral-700 whitespace-nowrap">
                      {e.category}
                    </td>
                    <td className="py-3 px-3 text-xs text-neutral-600 whitespace-nowrap">
                      {e.method}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-neutral-950 tabular-nums whitespace-nowrap">
                      {formatMoney(e.amount, sym)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditExpense(e)}
                          className="p-1.5 text-neutral-500 hover:text-neutral-950 rounded cursor-pointer"
                          title="Edit Expense"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(e)}
                          className="p-1.5 text-neutral-400 hover:text-red-700 rounded cursor-pointer"
                          title="Delete Expense"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-neutral-200 bg-neutral-50 text-xs font-semibold">
                <tr>
                  <td colSpan={4} className="py-3 px-4 text-neutral-700">
                    Filtered Total ({filtered.length} entries)
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatMoney(filteredSum, sym)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Expense"
        message={deleting ? `Delete expense "${deleting.title}" (${formatMoney(deleting.amount, sym)})?` : ''}
        onConfirm={() => {
          if (!deleting) return;
          void deleteExpense(deleting.id).then(() => {
            notify('Expense deleted.');
            setDeleting(null);
          });
        }}
      />
    </div>
  );
}
