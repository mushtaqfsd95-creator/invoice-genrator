import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  Order,
  ORDER_STATUSES,
  OrderItem,
  OrderStatus,
  PAYMENT_METHODS,
  PaymentMethod,
  PRODUCT_CATEGORIES,
  PRODUCT_SUGGESTIONS,
} from '../../types';
import { useBusiness } from '../../context/BusinessContext';
import { formatMoney, formatSequence, makeId, todayIso } from '../../lib/format';
import { btnPrimaryClass, btnSecondaryClass, FieldLabel, inputClass, Modal } from '../ui/Modal';

function blankItem(): OrderItem {
  return {
    id: makeId('item'),
    productName: '',
    description: '',
    category: 'Sportswear',
    quantity: 1,
    rate: 0,
    total: 0,
  };
}

export function OrderModal({
  open,
  onClose,
  editing,
  defaultCustomerId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Order | null;
  defaultCustomerId?: string;
  onSaved?: (order: Order) => void;
}) {
  const { customers, settings, saveOrder, notify } = useBusiness();

  const [customerId, setCustomerId] = useState('');
  const [orderDate, setOrderDate] = useState(todayIso());
  const [deliveryDate, setDeliveryDate] = useState('');
  const [status, setStatus] = useState<OrderStatus>('Pending');
  const [items, setItems] = useState<OrderItem[]>([blankItem()]);
  const [advancePayment, setAdvancePayment] = useState('0');
  const [advanceMethod, setAdvanceMethod] = useState<PaymentMethod>('Cash');
  const [advanceReference, setAdvanceReference] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setCustomerId(editing.customerId);
      setOrderDate(editing.orderDate);
      setDeliveryDate(editing.deliveryDate || '');
      setStatus(editing.status);
      setItems(
        editing.items.length > 0
          ? editing.items.map((i) => ({ ...i }))
          : [blankItem()]
      );
      setAdvancePayment(String(editing.advancePayment || 0));
      setAdvanceMethod('Cash');
      setAdvanceReference('');
      setNotes(editing.notes || '');
    } else {
      const firstActive = customers.find((c) => c.isActive)?.id || customers[0]?.id || '';
      setCustomerId(defaultCustomerId || firstActive);
      setOrderDate(todayIso());
      setDeliveryDate('');
      setStatus('Pending');
      setItems([blankItem()]);
      setAdvancePayment('0');
      setAdvanceMethod('Cash');
      setAdvanceReference('');
      setNotes('');
    }
    setError('');
  }, [open, editing, defaultCustomerId, customers]);

  const totals = useMemo(() => {
    const qty = items.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
    const amount = items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.rate) || 0), 0);
    const cost = items.reduce(
      (sum, i) =>
        sum +
        (i.costPerPiece !== undefined && Number.isFinite(Number(i.costPerPiece))
          ? (Number(i.quantity) || 0) * (Number(i.costPerPiece) || 0)
          : 0),
      0
    );
    const adv = Math.max(0, Number(advancePayment) || 0);
    return { qty, amount, cost, remaining: amount - adv };
  }, [items, advancePayment]);

  const updateItem = (idx: number, patch: Partial<OrderItem>) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const next = { ...item, ...patch };
        next.total = (Number(next.quantity) || 0) * (Number(next.rate) || 0);
        return next;
      })
    );
  };

  const addItem = () => {
    if (items.length >= 50) return;
    setItems((prev) => [...prev, blankItem()]);
  };

  const removeItem = (idx: number) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) {
      setError('Please select a customer.');
      return;
    }
    const validItems = items.filter((i) => i.productName.trim().length > 0);
    if (validItems.length === 0) {
      setError('Enter at least one product name.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const saved = await saveOrder({
        id: editing?.id,
        orderNumber: editing?.orderNumber,
        customerId,
        orderDate,
        deliveryDate,
        items: validItems,
        advancePayment: Number(advancePayment) || 0,
        advanceMethod,
        advanceReference,
        status,
        notes,
      });
      notify(editing ? `Updated order ${saved.orderNumber}.` : `Created order ${saved.orderNumber}.`);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save order.');
    } finally {
      setBusy(false);
    }
  };

  const previewOrderNo = editing
    ? editing.orderNumber
    : formatSequence(settings.orderPrefix, settings.nextOrderSeq);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit Order ${editing.orderNumber}` : 'Create New Order'}
      subtitle={`Order #: ${previewOrderNo} · Type any custom product name or pick a preset`}
      maxWidth="max-w-4xl"
    >
      <datalist id="mz-product-presets">
        {(Array.isArray(settings.productList) ? settings.productList : PRODUCT_SUGGESTIONS).map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <FieldLabel required>Customer / Party</FieldLabel>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className={inputClass}
              required
            >
              <option value="">Select customer…</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.customerCode}){!c.isActive ? ' [Inactive]' : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel required>Order Date</FieldLabel>
            <input
              type="date"
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <FieldLabel>Delivery Date</FieldLabel>
            <input
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel>Order Status</FieldLabel>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as OrderStatus)}
              className={inputClass}
            >
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Multi-product line items */}
        <div className="border border-neutral-200 rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 bg-neutral-50 border-b border-neutral-200">
            <span className="text-xs font-semibold text-neutral-900">
              Products &amp; Manufacturing Work ({items.length})
            </span>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-950 hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Product Row
            </button>
          </div>

          <div className="divide-y divide-neutral-200">
            {items.map((item, idx) => (
              <div key={item.id} className="p-3.5 space-y-2.5 bg-white">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                  <div className="md:col-span-4">
                    <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                      Product Name *
                    </label>
                    <input
                      type="text"
                      list="mz-product-presets"
                      value={item.productName}
                      onChange={(e) => updateItem(idx, { productName: e.target.value })}
                      className={inputClass}
                      placeholder="Sports T-Shirt, Shirt Front, custom…"
                      maxLength={120}
                      required
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                      Category
                    </label>
                    <select
                      value={item.category}
                      onChange={(e) => updateItem(idx, { category: e.target.value })}
                      className={inputClass}
                    >
                      {PRODUCT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                      Qty *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={item.quantity}
                      onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                      className={`${inputClass} font-mono tabular-nums text-right`}
                      required
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                      Rate / Pc ({settings.currencySymbol}) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={item.rate}
                      onChange={(e) => updateItem(idx, { rate: Number(e.target.value) })}
                      className={`${inputClass} font-mono tabular-nums text-right`}
                      required
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-2 pb-1.5">
                    <span className="font-mono text-sm font-semibold text-neutral-950 tabular-nums">
                      {formatMoney((Number(item.quantity) || 0) * (Number(item.rate) || 0), settings.currencySymbol)}
                    </span>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        className="p-1.5 text-neutral-400 hover:text-red-700 rounded cursor-pointer"
                        aria-label="Remove product row"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                  <div className="md:col-span-9">
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => updateItem(idx, { description: e.target.value })}
                      className={`${inputClass} text-xs py-1.5`}
                      placeholder="Optional description (fabric, GSM, print, sizes, colors…)"
                      maxLength={240}
                    />
                  </div>
                  <div className="md:col-span-3">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={item.costPerPiece ?? ''}
                      onChange={(e) =>
                        updateItem(idx, {
                          costPerPiece: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      className={`${inputClass} text-xs py-1.5 font-mono tabular-nums text-right`}
                      placeholder="Cost/Pc (optional)"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Advance & Totals */}
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-3">
            {!editing && (
              <div className="grid sm:grid-cols-3 gap-3 p-3.5 border border-neutral-200 rounded-lg bg-neutral-50/70">
                <div>
                  <FieldLabel>Advance Payment</FieldLabel>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={advancePayment}
                    onChange={(e) => setAdvancePayment(e.target.value)}
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <FieldLabel>Method</FieldLabel>
                  <select
                    value={advanceMethod}
                    onChange={(e) => setAdvanceMethod(e.target.value as PaymentMethod)}
                    className={inputClass}
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <FieldLabel>Ref # (optional)</FieldLabel>
                  <input
                    type="text"
                    value={advanceReference}
                    onChange={(e) => setAdvanceReference(e.target.value)}
                    className={inputClass}
                    placeholder="Slip / Trx ID"
                    maxLength={120}
                  />
                </div>
                <p className="sm:col-span-3 text-[11px] text-neutral-500">
                  Any advance entered here automatically records a linked payment entry so customer balance stays exact.
                </p>
              </div>
            )}
            {editing && (
              <p className="text-xs text-neutral-500 bg-neutral-50 border border-neutral-200 rounded-md p-3">
                Editing products or rates recalculates the order total and customer balance automatically. Manage received payments inside the Payments section to prevent duplicate entries.
              </p>
            )}
            <div>
              <FieldLabel>Order Notes</FieldLabel>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={inputClass}
                rows={2}
                placeholder="Delivery instructions, packing details, special notes…"
                maxLength={1000}
              />
            </div>
          </div>

          <div className="lg:col-span-5 border border-neutral-200 rounded-lg p-4 space-y-2.5 bg-white">
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-600">Total Quantity</span>
              <span className="font-mono tabular-nums font-medium">{totals.qty} pcs</span>
            </div>
            <div className="flex items-center justify-between text-sm pt-2 border-t border-neutral-100">
              <span className="text-neutral-950 font-semibold">Order Total Amount</span>
              <span className="font-mono tabular-nums text-base font-bold text-neutral-950">
                {formatMoney(totals.amount, settings.currencySymbol)}
              </span>
            </div>
            {totals.cost > 0 && (
              <div className="flex items-center justify-between text-xs text-neutral-600">
                <span>Entered Manufacturing Cost</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(totals.cost, settings.currencySymbol)}
                </span>
              </div>
            )}
            {!editing && (
              <>
                <div className="flex items-center justify-between text-sm text-neutral-600">
                  <span>Advance Payment</span>
                  <span className="font-mono tabular-nums">
                    - {formatMoney(Number(advancePayment) || 0, settings.currencySymbol)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm pt-2 border-t border-neutral-200">
                  <span className="font-medium text-neutral-900">Remaining on Order</span>
                  <span className="font-mono tabular-nums font-semibold text-neutral-950">
                    {formatMoney(totals.remaining, settings.currencySymbol)}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {error && <p className="text-xs text-red-700">{error}</p>}

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-200">
          <button type="button" onClick={onClose} className={btnSecondaryClass}>
            Cancel
          </button>
          <button type="submit" disabled={busy || customers.length === 0} className={btnPrimaryClass}>
            {busy ? 'Saving…' : editing ? 'Save Order Changes' : 'Create Order'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
