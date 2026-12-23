import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Customer } from '../../types';
import { useBusiness } from '../../context/BusinessContext';
import { checkDuplicateCustomer } from '../../lib/accounting';
import { formatSequence, todayIso } from '../../lib/format';
import { btnPrimaryClass, btnSecondaryClass, FieldLabel, inputClass, Modal } from '../ui/Modal';

export function CustomerModal({
  open,
  onClose,
  editing,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Customer | null;
  onSaved?: (customer: Customer) => void;
}) {
  const { customers, settings, saveCustomer, notify } = useBusiness();

  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [registrationDate, setRegistrationDate] = useState(todayIso());
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setName(editing.name);
      setBusinessName(editing.businessName);
      setPhone(editing.phone);
      setWhatsapp(editing.whatsapp);
      setAddress(editing.address);
      setCity(editing.city);
      setOpeningBalance(String(editing.openingBalance || 0));
      setRegistrationDate(editing.registrationDate || todayIso());
      setNotes(editing.notes);
      setIsActive(editing.isActive);
    } else {
      setName('');
      setBusinessName('');
      setPhone('');
      setWhatsapp('');
      setAddress('');
      setCity('');
      setOpeningBalance('0');
      setRegistrationDate(todayIso());
      setNotes('');
      setIsActive(true);
    }
    setError('');
  }, [open, editing]);

  const duplicateMatch = useMemo(() => {
    if (!open) return null;
    if (!name.trim() && !phone.trim()) return null;
    return checkDuplicateCustomer(customers, name, phone, editing?.id);
  }, [open, customers, name, phone, editing?.id]);

  const previewCode = editing
    ? editing.customerCode
    : formatSequence(settings.customerPrefix, settings.nextCustomerSeq);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Customer name is required.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const saved = await saveCustomer({
        id: editing?.id,
        customerCode: editing?.customerCode,
        name: name.trim(),
        businessName: businessName.trim(),
        phone: phone.trim(),
        whatsapp: (whatsapp || phone).trim(),
        address: address.trim(),
        city: city.trim(),
        openingBalance: Number(openingBalance) || 0,
        registrationDate,
        notes: notes.trim(),
        isActive,
      });
      notify(editing ? `Updated ${saved.name}.` : `Added customer ${saved.name} (${saved.customerCode}).`);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save customer.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit Customer / Party' : 'Add New Customer / Party'}
      subtitle={`Customer ID: ${previewCode}`}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {duplicateMatch && (
          <div className="flex items-start gap-2.5 p-3 border border-amber-300 bg-amber-50 rounded-md text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <div>
              <p className="font-semibold">Possible duplicate customer detected</p>
              <p className="mt-0.5">
                Matches existing party <strong>{duplicateMatch.name}</strong> ({duplicateMatch.customerCode}
                {duplicateMatch.phone ? ` · ${duplicateMatch.phone}` : ''}). Please confirm before saving.
              </p>
            </div>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel required>Customer Name</FieldLabel>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              placeholder="e.g., Bilal Ahmed"
              maxLength={120}
              required
              autoFocus
            />
          </div>
          <div>
            <FieldLabel>Business / Shop Name</FieldLabel>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className={inputClass}
              placeholder="e.g., Al-Fateh Sports House"
              maxLength={160}
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel>Phone Number</FieldLabel>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClass}
              placeholder="0300-1234567"
              maxLength={40}
            />
          </div>
          <div>
            <FieldLabel>WhatsApp Number</FieldLabel>
            <input
              type="text"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className={inputClass}
              placeholder="Leave blank to copy phone"
              maxLength={40}
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel>City</FieldLabel>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className={inputClass}
              placeholder="e.g., Sialkot, Lahore"
              maxLength={80}
            />
          </div>
          <div>
            <FieldLabel>Registration Date</FieldLabel>
            <input
              type="date"
              value={registrationDate}
              onChange={(e) => setRegistrationDate(e.target.value)}
              className={inputClass}
              required
            />
          </div>
        </div>

        <div>
          <FieldLabel>Complete Address</FieldLabel>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className={inputClass}
            placeholder="Street, market, area"
            maxLength={400}
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel>Advance Payment ({settings.currencySymbol})</FieldLabel>
            <input
              type="number"
              step="any"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              className={`${inputClass} font-mono tabular-nums`}
              placeholder="0"
            />
            <p className="text-[11px] text-neutral-500 mt-1">
              Positive if customer owes you; negative for prior advance.
            </p>
          </div>
          <div className="flex items-end pb-1">
            <label className="flex items-center gap-2.5 text-sm text-neutral-800 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-neutral-950 rounded"
              />
              <span>Active customer account</span>
            </label>
          </div>
        </div>

        <div>
          <FieldLabel>Additional Notes</FieldLabel>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={inputClass}
            rows={2}
            placeholder="Preferred fabrics, payment terms, sizing notes…"
            maxLength={1000}
          />
        </div>

        {error && <p className="text-xs text-red-700">{error}</p>}

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-200">
          <button type="button" onClick={onClose} className={btnSecondaryClass}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={btnPrimaryClass}>
            {busy ? 'Saving…' : editing ? 'Save Changes' : 'Add Customer'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
