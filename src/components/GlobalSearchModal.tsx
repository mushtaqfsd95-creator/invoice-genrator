import React, { useMemo, useState } from 'react';
import { FileText, Receipt, Search, ShoppingBag, Users, Wallet } from 'lucide-react';
import { NavSection } from '../types';
import { useBusiness } from '../context/BusinessContext';
import { formatMoney, formatShortDate } from '../lib/format';
import { Modal } from './ui/Modal';

export function GlobalSearchModal({
  open,
  onClose,
  onNavigate,
  onOpenCustomer,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (section: NavSection) => void;
  onOpenCustomer: (customerId: string) => void;
}) {
  const { settings, customers, orders, invoices, payments, expenses } = useBusiness();
  const sym = settings.currencySymbol || 'Rs.';
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!q) {
      return { customers: customers.slice(0, 4), orders: orders.slice(0, 4), invoices: [], payments: [], expenses: [] };
    }
    return {
      customers: customers
        .filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.phone.toLowerCase().includes(q) ||
            c.businessName.toLowerCase().includes(q) ||
            c.customerCode.toLowerCase().includes(q)
        )
        .slice(0, 6),
      orders: orders
        .filter(
          (o) =>
            o.orderNumber.toLowerCase().includes(q) ||
            o.customerName.toLowerCase().includes(q) ||
            o.items.some((i) => i.productName.toLowerCase().includes(q))
        )
        .slice(0, 6),
      invoices: invoices
        .filter(
          (inv) =>
            inv.invoiceNumber.toLowerCase().includes(q) ||
            inv.customerName.toLowerCase().includes(q)
        )
        .slice(0, 5),
      payments: payments
        .filter(
          (p) =>
            p.paymentNumber.toLowerCase().includes(q) ||
            p.customerName.toLowerCase().includes(q) ||
            p.reference.toLowerCase().includes(q) ||
            p.method.toLowerCase().includes(q)
        )
        .slice(0, 5),
      expenses: expenses
        .filter(
          (e) =>
            e.title.toLowerCase().includes(q) ||
            e.category.toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [q, customers, orders, invoices, payments, expenses]);

  const totalCount =
    results.customers.length +
    results.orders.length +
    results.invoices.length +
    results.payments.length +
    results.expenses.length;

  return (
    <Modal open={open} onClose={onClose} title="Global Search" maxWidth="max-w-xl">
      <div className="space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search customer, phone, order #, invoice #, product, payment…"
            className="w-full pl-9 pr-3 py-2.5 text-sm border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-neutral-950"
            autoFocus
          />
        </div>

        {totalCount === 0 ? (
          <p className="text-sm text-neutral-500 text-center py-8">
            No matching records found for &ldquo;{query}&rdquo;.
          </p>
        ) : (
          <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
            {results.customers.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold text-neutral-500 mb-1.5 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" /> Customers
                </p>
                <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-md">
                  {results.customers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onOpenCustomer(c.id);
                        onClose();
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-neutral-50 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <p className="text-sm font-medium text-neutral-950">{c.name}</p>
                        <p className="text-xs text-neutral-500">
                          {c.customerCode}
                          {c.phone ? ` · ${c.phone}` : ''}
                        </p>
                      </div>
                      <span className="text-xs text-neutral-500">{c.city}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.orders.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold text-neutral-500 mb-1.5 flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5" /> Orders
                </p>
                <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-md">
                  {results.orders.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        onNavigate('orders');
                        onClose();
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-neutral-50 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <p className="text-sm font-medium text-neutral-950">
                          <span className="font-mono text-xs mr-1.5">{o.orderNumber}</span>
                          {o.customerName}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {o.items.map((i) => i.productName).join(', ')}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-medium shrink-0">
                        {formatMoney(o.totalAmount, sym)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.invoices.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold text-neutral-500 mb-1.5 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" /> Invoices
                </p>
                <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-md">
                  {results.invoices.map((inv) => (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => {
                        onNavigate('invoices');
                        onClose();
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-neutral-50 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <p className="text-sm font-medium text-neutral-950">
                          <span className="font-mono text-xs mr-1.5">{inv.invoiceNumber}</span>
                          {inv.customerName}
                        </p>
                        <p className="text-xs text-neutral-500">{formatShortDate(inv.invoiceDate)}</p>
                      </div>
                      <span className="font-mono text-xs font-medium shrink-0">
                        {formatMoney(inv.remainingBalance, sym)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.payments.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold text-neutral-500 mb-1.5 flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5" /> Payments
                </p>
                <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-md">
                  {results.payments.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onNavigate('payments');
                        onClose();
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-neutral-50 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <p className="text-sm font-medium text-neutral-950">
                          <span className="font-mono text-xs mr-1.5">{p.paymentNumber}</span>
                          {p.customerName}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {p.method}
                          {p.reference ? ` · ${p.reference}` : ''}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-medium text-emerald-700 shrink-0">
                        {formatMoney(p.amount, sym)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.expenses.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold text-neutral-500 mb-1.5 flex items-center gap-1.5">
                  <Receipt className="w-3.5 h-3.5" /> Expenses
                </p>
                <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-md">
                  {results.expenses.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => {
                        onNavigate('expenses');
                        onClose();
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-neutral-50 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <p className="text-sm font-medium text-neutral-950">{e.title}</p>
                        <p className="text-xs text-neutral-500">{e.category}</p>
                      </div>
                      <span className="font-mono text-xs font-medium shrink-0">
                        {formatMoney(e.amount, sym)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
