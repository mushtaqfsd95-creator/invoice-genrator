import React, { useMemo, useState } from 'react';
import { Download, Edit2, FileText, Plus, Search, Trash2 } from 'lucide-react';
import { Order, ORDER_STATUSES, OrderStatus } from '../types';
import { useBusiness } from '../context/BusinessContext';
import { getOrderPaidAmount } from '../lib/accounting';
import { downloadCsv } from '../lib/exports';
import { formatMoney, formatShortDate, statusTextClass } from '../lib/format';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  EmptyState,
  inputClass,
} from '../components/ui/Modal';

export function OrdersPage({
  onAddOrder,
  onEditOrder,
  onGenerateInvoice,
}: {
  onAddOrder: () => void;
  onEditOrder: (order: Order) => void;
  onGenerateInvoice: (customerId: string, orderId: string) => void;
}) {
  const { settings, customers, orders, payments, updateOrderStatus, deleteOrder, notify } =
    useBusiness();
  const sym = settings.currencySymbol || 'Rs.';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [customerFilter, setCustomerFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [deleting, setDeleting] = useState<Order | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (customerFilter !== 'all' && o.customerId !== customerFilter) return false;
      if (fromDate && o.orderDate < fromDate) return false;
      if (toDate && o.orderDate > toDate) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.items.some((i) => i.productName.toLowerCase().includes(q)) ||
        o.notes.toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter, customerFilter, fromDate, toDate]);

  const filteredTotals = useMemo(() => {
    const active = filtered.filter((o) => o.status !== 'Cancelled');
    return {
      qty: active.reduce((s, o) => s + o.totalQuantity, 0),
      amount: active.reduce((s, o) => s + o.totalAmount, 0),
    };
  }, [filtered]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-950">
            Orders
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {filtered.length} orders shown · {filteredTotals.qty} pcs ·{' '}
            <span className="font-mono">{formatMoney(filteredTotals.amount, sym)}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'MZ_HOSIERY_Orders.csv',
                ['Order #', 'Date', 'Delivery', 'Customer', 'Products', 'Qty', 'Total', 'Status'],
                filtered.map((o) => [
                  o.orderNumber,
                  o.orderDate,
                  o.deliveryDate,
                  o.customerName,
                  o.items.map((i) => `${i.productName} (${i.quantity}x${i.rate})`).join('; '),
                  o.totalQuantity,
                  o.totalAmount,
                  o.status,
                ])
              )
            }
            className={btnSecondaryClass}
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button type="button" onClick={onAddOrder} className={btnPrimaryClass}>
            <Plus className="w-4 h-4" />
            Create New Order
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer, product…"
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
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | OrderStatus)}
          className={inputClass}
        >
          <option value="All">All Statuses</option>
          {ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className={`${inputClass} text-xs`}
            title="From date"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className={`${inputClass} text-xs`}
            title="To date"
          />
        </div>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          title="No manufacturing orders yet"
          description="Create customizable multi-product orders for T-shirts, trousers, sublimation kits, cricket uniforms, cut panels, or any custom work."
          actionLabel="Create First Order"
          onAction={onAddOrder}
        />
      ) : (
        <div className="border border-neutral-200 rounded-lg bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500 bg-neutral-50">
                  <th className="py-3 px-4 font-medium">Order #</th>
                  <th className="py-3 px-3 font-medium">Date</th>
                  <th className="py-3 px-3 font-medium">Customer</th>
                  <th className="py-3 px-3 font-medium">Products</th>
                  <th className="py-3 px-3 font-medium text-right">Qty</th>
                  <th className="py-3 px-3 font-medium text-right">Total</th>
                  <th className="py-3 px-3 font-medium text-right">Paid (Linked)</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-neutral-500">
                      No orders match your filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((o) => {
                    const paidLinked = getOrderPaidAmount(o.id, payments);
                    return (
                      <tr key={o.id} className="hover:bg-neutral-50/70">
                        <td className="py-3 px-4 font-mono text-xs font-medium whitespace-nowrap">
                          {o.orderNumber}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-neutral-600 whitespace-nowrap">
                          <p>{formatShortDate(o.orderDate)}</p>
                          {o.deliveryDate && (
                            <p className="text-[11px] text-neutral-400">
                              Due {formatShortDate(o.deliveryDate)}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-3 font-medium text-neutral-950 whitespace-nowrap">
                          {o.customerName}
                        </td>
                        <td className="py-3 px-3 text-xs text-neutral-600 max-w-xs">
                          {o.items.map((i) => `${i.productName} (${i.quantity})`).join(', ')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                          {o.totalQuantity}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                          {formatMoney(o.totalAmount, sym)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-emerald-700 tabular-nums whitespace-nowrap">
                          {paidLinked > 0 ? formatMoney(paidLinked, sym) : '—'}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <select
                            value={o.status}
                            onChange={(e) => {
                              const nextStatus = e.target.value as OrderStatus;
                              void updateOrderStatus(o, nextStatus).then(() =>
                                notify(`${o.orderNumber} set to ${nextStatus}.`)
                              );
                            }}
                            className={`text-xs font-medium bg-transparent border border-neutral-200 rounded px-2 py-1 cursor-pointer focus:outline-none focus:ring-1 focus:ring-neutral-950 ${statusTextClass(o.status)}`}
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st} className="text-neutral-900">
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onGenerateInvoice(o.customerId, o.id)}
                              className="p-1.5 text-neutral-500 hover:text-neutral-950 rounded cursor-pointer"
                              title="Generate Invoice"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditOrder(o)}
                              className="p-1.5 text-neutral-500 hover:text-neutral-950 rounded cursor-pointer"
                              title="Edit Order"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(o)}
                              className="p-1.5 text-neutral-400 hover:text-red-700 rounded cursor-pointer"
                              title="Delete Order"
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
        title="Delete Order"
        message={
          deleting
            ? `Delete ${deleting.orderNumber} for ${deleting.customerName}? Customer balance and reports will recalculate automatically.`
            : ''
        }
        onConfirm={() => {
          if (!deleting) return;
          void deleteOrder(deleting.id).then(() => {
            notify(`Deleted order ${deleting.orderNumber}.`);
            setDeleting(null);
          });
        }}
      />
    </div>
  );
}
