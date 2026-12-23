import React, { useEffect, useMemo, useState } from 'react';
import { Payment, PAYMENT_METHODS, PaymentMethod } from '../../types';
import { useBusiness } from '../../context/BusinessContext';
import { formatMoney, formatSequence, todayIso } from '../../lib/format';
import { btnPrimaryClass, btnSecondaryClass, FieldLabel, inputClass, Modal } from '../ui/Modal';

export function PaymentModal({
  open,
  onClose,
  editing,
  defaultCustomerId,
  defaultOrderId,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Payment | null;
  defaultCustomerId?: string;
  defaultOrderId?: string;
}) {
  const { customers, orders, customerSummaries, settings, savePayment, notify } = useBusiness();

  const [customerId, setCustomerId] = useState('');
  const [orderId, setOrderId] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayIso());
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [isAdvance, setIsAdvance] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setCustomerId(editing.customerId);
      setOrderId(editing.orderId || '');
      setPaymentDate(editing.paymentDate);
      setAmount(String(editing.amount));
      setMethod(editing.method);
      setReference(editing.reference || '');
      setNotes(editing.notes || '');
      setIsAdvance(Boolean(editing.isAdvance));
    } else {
      const first = defaultCustomerId || customers.find((c) => c.isActive)?.id || customers[0]?.id || '';
      setCustomerId(first);
      setOrderId(defaultOrderId || '');
      setPaymentDate(todayIso());
      setAmount('');
      setMethod('Cash');
      setReference('');
      setNotes('');
      setIsAdvance(false);
    }
    setError('');
  }, [open, editing, defaultCustomerId, defaultOrderId, customers]);

  const customerSummary = useMemo(
    () => (customerId ? customerSummaries.get(customerId) : undefined),
    [customerId, customerSummaries]
  );

  const customerOrders = useMemo(
    () => orders.filter((o) => o.customerId === customerId && o.status !== 'Cancelled'),
    [orders, customerId]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) {
      setError('Select a customer.');
      return;
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Enter a valid amount greater than zero.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const saved = await savePayment({
        id: editing?.id,
        paymentNumber: editing?.paymentNumber,
        customerId,
        orderId,
        paymentDate,
        amount: amt,
        method,
        reference,
        notes,
        isAdvance,
      });
      notify(editing ? `Updated payment ${saved.paymentNumber}.` : `Recorded payment ${saved.paymentNumber}.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save payment.');
    } finally {
      setBusy(false);
    }
  };

  const previewNo = editing
    ? editing.paymentNumber
    : formatSequence(settings.paymentPrefix, settings.nextPaymentSeq);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit Payment ${editing.paymentNumber}` : 'Record Customer Payment'}
      subtitle={`Receipt #: ${previewNo}`}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <FieldLabel required>Customer / Party</FieldLabel>
          <select
            value={customerId}
            onChange={(e) => {
              setCustomerId(e.target.value);
              setOrderId('');
            }}
            className={inputClass}
            required
          >
            <option value="">Select customer…</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.customerCode})
              </option>
            ))}
          </select>
        </div>

        {customerSummary && (
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-md text-xs">
            <span className="text-neutral-600">Current Pending Balance</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                customerSummary.pendingBalance > 0 ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {formatMoney(customerSummary.pendingBalance, settings.currencySymbol)}
            </span>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel required>Payment Date</FieldLabel>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <FieldLabel required>Amount ({settings.currencySymbol})</FieldLabel>
            <input
              type="number"
              min="1"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${inputClass} font-mono tabular-nums`}
              placeholder="0"
              required
              autoFocus
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel required>Payment Method</FieldLabel>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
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
            <FieldLabel>Transaction Reference</FieldLabel>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className={inputClass}
              placeholder="Bank slip / Trx ID"
              maxLength={120}
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 items-center">
          <div>
            <FieldLabel>Link to Order (optional)</FieldLabel>
            <select
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              className={inputClass}
            >
              <option value="">General Account Payment</option>
              {customerOrders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.orderNumber} — {formatMoney(o.totalAmount, settings.currencySymbol)}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm text-neutral-800 pt-5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isAdvance}
              onChange={(e) => setIsAdvance(e.target.checked)}
              className="w-4 h-4 accent-neutral-950 rounded"
            />
            <span>Mark as advance payment</span>
          </label>
        </div>

        <div>
          <FieldLabel>Payment Notes</FieldLabel>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={inputClass}
            rows={2}
            placeholder="Received by hand, cheque details, etc."
            maxLength={1000}
          />
        </div>

        {error && <p className="text-xs text-red-700">{error}</p>}

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-200">
          <button type="button" onClick={onClose} className={btnSecondaryClass}>
            Cancel
          </button>
          <button type="submit" disabled={busy || customers.length === 0} className={btnPrimaryClass}>
            {busy ? 'Saving…' : editing ? 'Save Changes' : 'Save Payment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
