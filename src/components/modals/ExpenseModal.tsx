import React, { useEffect, useState } from 'react';
import {
  Expense,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  PAYMENT_METHODS,
  PaymentMethod,
} from '../../types';
import { useBusiness } from '../../context/BusinessContext';
import { todayIso } from '../../lib/format';
import { btnPrimaryClass, btnSecondaryClass, FieldLabel, inputClass, Modal } from '../ui/Modal';

export function ExpenseModal({
  open,
  onClose,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Expense | null;
}) {
  const { settings, saveExpense, notify } = useBusiness();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Fabric');
  const [expenseDate, setExpenseDate] = useState(todayIso());
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setTitle(editing.title);
      setCategory(editing.category);
      setExpenseDate(editing.expenseDate);
      setAmount(String(editing.amount));
      setMethod(editing.method);
      setDescription(editing.description || '');
    } else {
      setTitle('');
      setCategory('Fabric');
      setExpenseDate(todayIso());
      setAmount('');
      setMethod('Cash');
      setDescription('');
    }
    setError('');
  }, [open, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Expense title is required.');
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
      await saveExpense({
        id: editing?.id,
        title: title.trim(),
        category,
        expenseDate,
        amount: amt,
        method,
        description: description.trim(),
      });
      notify(editing ? 'Updated expense.' : 'Expense recorded.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit Expense' : 'Add Business Expense'}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <FieldLabel required>Expense Title</FieldLabel>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputClass}
            placeholder="e.g., Interlock fabric roll, factory electricity bill"
            maxLength={160}
            required
            autoFocus
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel required>Category</FieldLabel>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className={inputClass}
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel required>Expense Date</FieldLabel>
            <input
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className={inputClass}
              required
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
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
            />
          </div>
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
        </div>

        <div>
          <FieldLabel>Description / Notes</FieldLabel>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputClass}
            rows={2}
            placeholder="Supplier name, bill month, or quantity purchased…"
            maxLength={1000}
          />
        </div>

        {error && <p className="text-xs text-red-700">{error}</p>}

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-200">
          <button type="button" onClick={onClose} className={btnSecondaryClass}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={btnPrimaryClass}>
            {busy ? 'Saving…' : editing ? 'Save Changes' : 'Add Expense'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
