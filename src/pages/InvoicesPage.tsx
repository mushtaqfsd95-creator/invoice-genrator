import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Eye,
  MessageCircle,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { Invoice, InvoiceItem } from '../types';
import { useBusiness } from '../context/BusinessContext';
import { exportInvoicePdf } from '../lib/exports';
import {
  formatMoney,
  formatSequence,
  formatShortDate,
  makeId,
  normalizePhoneForWhatsApp,
  todayIso,
} from '../lib/format';
import {
  BrandMark,
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  FieldLabel,
  inputClass,
} from '../components/ui/Modal';

export function InvoicesPage({
  prefill,
  onClearPrefill,
}: {
  prefill?: { customerId?: string; orderId?: string } | null;
  onClearPrefill?: () => void;
}) {
  const {
    settings,
    logoDataUrl,
    saveLogo,
    customers,
    orders,
    customerSummaries,
    invoices,
    saveInvoice,
    saveSettings,
    deleteInvoice,
    notify,
  } = useBusiness();
  const sym = settings.currencySymbol || 'Rs.';

  const [tab, setTab] = useState<'builder' | 'archive'>('builder');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [invoiceNumber, setInvoiceNumber] = useState(
    formatSequence(settings.invoicePrefix, settings.nextInvoiceSeq)
  );
  const [invoiceTitle, setInvoiceTitle] = useState(settings.invoiceTitle || 'INVOICE');
  const [invoiceDate, setInvoiceDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [orderId, setOrderId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerBusiness, setCustomerBusiness] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [items, setItems] = useState<InvoiceItem[]>([
    { id: makeId('ii'), productName: '', description: '', quantity: 1, rate: 0, total: 0 },
  ]);
  const [previousBalance, setPreviousBalance] = useState('0');
  const [paymentReceived, setPaymentReceived] = useState('0');
  const [notes, setNotes] = useState(settings.defaultInvoiceNotes);
  const [paymentInstructions, setPaymentInstructions] = useState(settings.defaultPaymentInstructions);
  const [footer, setFooter] = useState(settings.defaultInvoiceFooter);

  // Editable business header fields (saves back to settings if requested)
  const [bizName, setBizName] = useState(settings.businessName);
  const [bizTagline, setBizTagline] = useState(settings.tagline);
  const [bizPhone, setBizPhone] = useState(settings.phone);
  const [bizAddress, setBizAddress] = useState(settings.address);

  const [busy, setBusy] = useState(false);
  const [archiveSearch, setArchiveSearch] = useState('');
  const [archiveCustomer, setArchiveCustomer] = useState('all');
  const [archiveFrom, setArchiveFrom] = useState('');
  const [archiveTo, setArchiveTo] = useState('');
  const [deleting, setDeleting] = useState<Invoice | null>(null);

  useEffect(() => {
    setBizName(settings.businessName);
    setBizTagline(settings.tagline);
    setBizPhone(settings.phone);
    setBizAddress(settings.address);
  }, [settings.businessName, settings.tagline, settings.phone, settings.address]);

  const applyCustomer = (cid: string, oid?: string) => {
    setCustomerId(cid);
    const cust = customers.find((c) => c.id === cid);
    if (!cust) return;
    setCustomerName(cust.name);
    setCustomerBusiness(cust.businessName);
    setCustomerPhone(cust.phone);
    setCustomerAddress([cust.address, cust.city].filter(Boolean).join(', '));
    const summary = customerSummaries.get(cid);
    if (oid) {
      const ord = orders.find((o) => o.id === oid);
      if (ord) {
        setOrderId(ord.id);
        setItems(
          ord.items.map((i) => ({
            id: makeId('ii'),
            productName: i.productName,
            description: i.description,
            quantity: i.quantity,
            rate: i.rate,
            total: i.total,
          }))
        );
        // Previous balance excluding this order's total so we don't double-count
        const prev = (summary?.pendingBalance ?? 0) - (ord.status !== 'Cancelled' ? ord.totalAmount : 0);
        setPreviousBalance(String(prev));
        setPaymentReceived('0');
        return;
      }
    }
    setOrderId('');
    setPreviousBalance(String(summary?.pendingBalance ?? cust.openingBalance ?? 0));
  };

  useEffect(() => {
    if (!prefill) return;
    setTab('builder');
    setEditingId(null);
    setInvoiceNumber(formatSequence(settings.invoicePrefix, settings.nextInvoiceSeq));
    if (prefill.customerId) {
      applyCustomer(prefill.customerId, prefill.orderId);
    }
    onClearPrefill?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  const customerOrders = useMemo(
    () => orders.filter((o) => o.customerId === customerId && o.status !== 'Cancelled'),
    [orders, customerId]
  );

  const subtotal = items.reduce((s, i) => s + (Number(i.quantity) || 0) * (Number(i.rate) || 0), 0);
  const prevBalNum = Number(previousBalance) || 0;
  const paidNum = Number(paymentReceived) || 0;
  const remainingBalance = subtotal + prevBalNum - paidNum;

  const previewInvoice: Invoice = {
    id: editingId || 'preview',
    ownerId: settings.ownerId,
    invoiceNumber,
    invoiceTitle,
    invoiceDate,
    dueDate,
    customerId,
    customerName: customerName || 'Customer Name',
    customerBusiness,
    customerPhone,
    customerAddress,
    orderId,
    items: items.map((i) => ({
      ...i,
      total: (Number(i.quantity) || 0) * (Number(i.rate) || 0),
    })),
    subtotal,
    previousBalance: prevBalNum,
    paymentReceived: paidNum,
    remainingBalance,
    notes,
    paymentInstructions,
    footer,
  };

  const previewSettings = {
    ...settings,
    businessName: bizName,
    tagline: bizTagline,
    phone: bizPhone,
    address: bizAddress,
  };

  const resetBuilder = () => {
    setEditingId(null);
    setInvoiceNumber(formatSequence(settings.invoicePrefix, settings.nextInvoiceSeq));
    setInvoiceTitle(settings.invoiceTitle || 'INVOICE');
    setInvoiceDate(todayIso());
    setDueDate('');
    setCustomerId('');
    setOrderId('');
    setCustomerName('');
    setCustomerBusiness('');
    setCustomerPhone('');
    setCustomerAddress('');
    setItems([{ id: makeId('ii'), productName: '', description: '', quantity: 1, rate: 0, total: 0 }]);
    setPreviousBalance('0');
    setPaymentReceived('0');
    setNotes(settings.defaultInvoiceNotes);
    setPaymentInstructions(settings.defaultPaymentInstructions);
    setFooter(settings.defaultInvoiceFooter);
  };

  const loadInvoiceToBuilder = (inv: Invoice) => {
    setEditingId(inv.id);
    setInvoiceNumber(inv.invoiceNumber);
    setInvoiceTitle(inv.invoiceTitle);
    setInvoiceDate(inv.invoiceDate);
    setDueDate(inv.dueDate || '');
    setCustomerId(inv.customerId);
    setOrderId(inv.orderId || '');
    setCustomerName(inv.customerName);
    setCustomerBusiness(inv.customerBusiness);
    setCustomerPhone(inv.customerPhone);
    setCustomerAddress(inv.customerAddress);
    setItems(inv.items.map((i) => ({ ...i })));
    setPreviousBalance(String(inv.previousBalance));
    setPaymentReceived(String(inv.paymentReceived));
    setNotes(inv.notes);
    setPaymentInstructions(inv.paymentInstructions);
    setFooter(inv.footer);
    setTab('builder');
  };

  const handleLogoUpload = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 160;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        saveLogo(canvas.toDataURL('image/png'));
        notify('Logo updated.');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!customerId) {
      notify('Please select a customer before saving invoice.', 'error');
      return;
    }
    const cleanItems = items.filter((i) => i.productName.trim().length > 0);
    if (cleanItems.length === 0) {
      notify('Add at least one invoice item.', 'error');
      return;
    }
    setBusy(true);
    try {
      const saved = await saveInvoice({
        id: editingId || undefined,
        invoiceNumber,
        invoiceTitle,
        invoiceDate,
        dueDate,
        customerId,
        customerName,
        customerBusiness,
        customerPhone,
        customerAddress,
        orderId,
        items: cleanItems,
        subtotal,
        previousBalance: prevBalNum,
        paymentReceived: paidNum,
        remainingBalance,
        notes,
        paymentInstructions,
        footer,
      });
      if (
        bizName !== settings.businessName ||
        bizTagline !== settings.tagline ||
        bizPhone !== settings.phone ||
        bizAddress !== settings.address
      ) {
        await saveSettings({
          businessName: bizName,
          tagline: bizTagline,
          phone: bizPhone,
          address: bizAddress,
        });
      }
      setEditingId(saved.id);
      notify(`Saved invoice ${saved.invoiceNumber}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save invoice.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const shareWhatsApp = (inv: Invoice) => {
    const waPhone = normalizePhoneForWhatsApp(inv.customerPhone || settings.whatsapp);
    const lines = [
      `*${bizName}*`,
      `${inv.invoiceTitle} #: ${inv.invoiceNumber}`,
      `Date: ${formatShortDate(inv.invoiceDate)}`,
      `Customer: ${inv.customerName}`,
      '---',
      ...inv.items
        .filter((i) => i.productName.trim())
        .map((i) => `• ${i.productName}: ${i.quantity} × ${formatMoney(i.rate, sym)} = ${formatMoney(i.total, sym)}`),
      '---',
      `Subtotal: ${formatMoney(inv.subtotal, sym)}`,
      `Previous Balance: ${formatMoney(inv.previousBalance, sym)}`,
      `Payment Received: ${formatMoney(inv.paymentReceived, sym)}`,
      `*Remaining Balance: ${formatMoney(inv.remainingBalance, sym)}*`,
    ].join('\n');
    const url = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(lines)}`
      : `https://wa.me/?text=${encodeURIComponent(lines)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const filteredArchive = useMemo(() => {
    const q = archiveSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (archiveCustomer !== 'all' && inv.customerId !== archiveCustomer) return false;
      if (archiveFrom && inv.invoiceDate < archiveFrom) return false;
      if (archiveTo && inv.invoiceDate > archiveTo) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.invoiceTitle.toLowerCase().includes(q)
      );
    });
  }, [invoices, archiveSearch, archiveCustomer, archiveFrom, archiveTo]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-950">
            Invoices
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Create, customize, print, download PDF, and share invoices via WhatsApp
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('builder')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'builder' ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600'
            }`}
          >
            Invoice Generator
          </button>
          <button
            type="button"
            onClick={() => setTab('archive')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'archive' ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600'
            }`}
          >
            Saved Invoices ({invoices.length})
          </button>
        </div>
      </div>

      {tab === 'builder' ? (
        <div className="grid xl:grid-cols-12 gap-6 items-start">
          {/* Editor column */}
          <div className="xl:col-span-5 space-y-4 border border-neutral-200 rounded-lg p-5 bg-white no-print">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <h2 className="font-display text-sm font-semibold text-neutral-950">
                {editingId ? `Editing ${invoiceNumber}` : 'New Invoice'}
              </h2>
              <button
                type="button"
                onClick={resetBuilder}
                className="text-xs font-medium text-neutral-600 hover:text-neutral-950 cursor-pointer"
              >
                Reset
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <FieldLabel>Invoice Title</FieldLabel>
                <input
                  type="text"
                  value={invoiceTitle}
                  onChange={(e) => setInvoiceTitle(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <FieldLabel>Invoice #</FieldLabel>
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <FieldLabel>Invoice Date</FieldLabel>
                <input
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <FieldLabel>Due Date (optional)</FieldLabel>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-neutral-100">
              <div>
                <FieldLabel required>Select Customer</FieldLabel>
                <select
                  value={customerId}
                  onChange={(e) => applyCustomer(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Choose customer…</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.customerCode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>Import From Order</FieldLabel>
                <select
                  value={orderId}
                  onChange={(e) => applyCustomer(customerId, e.target.value)}
                  className={inputClass}
                  disabled={!customerId}
                >
                  <option value="">Custom line items</option>
                  {customerOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} — {formatMoney(o.totalAmount, sym)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2 pt-2 border-t border-neutral-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-800">Items</span>
                <button
                  type="button"
                  onClick={() =>
                    setItems((prev) => [
                      ...prev,
                      { id: makeId('ii'), productName: '', description: '', quantity: 1, rate: 0, total: 0 },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-neutral-950 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Row
                </button>
              </div>
              {items.map((item, idx) => (
                <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Product / work"
                    value={item.productName}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, productName: e.target.value } : x))
                      )
                    }
                    className={`${inputClass} col-span-5 text-xs py-1.5`}
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Qty"
                    value={item.quantity}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? {
                                ...x,
                                quantity: Number(e.target.value),
                                total: Number(e.target.value) * (Number(x.rate) || 0),
                              }
                            : x
                        )
                      )
                    }
                    className={`${inputClass} col-span-2 text-xs py-1.5 font-mono text-right`}
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Rate"
                    value={item.rate}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? {
                                ...x,
                                rate: Number(e.target.value),
                                total: (Number(x.quantity) || 0) * Number(e.target.value),
                              }
                            : x
                        )
                      )
                    }
                    className={`${inputClass} col-span-4 text-xs py-1.5 font-mono text-right`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev))
                    }
                    className="col-span-1 text-neutral-400 hover:text-red-700 flex justify-center cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Balance Overrides */}
            <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-neutral-100">
              <div>
                <FieldLabel>Previous Balance ({sym})</FieldLabel>
                <input
                  type="number"
                  step="any"
                  value={previousBalance}
                  onChange={(e) => setPreviousBalance(e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <FieldLabel>Payment Received ({sym})</FieldLabel>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={paymentReceived}
                  onChange={(e) => setPaymentReceived(e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            </div>

            {/* Business Header Customization */}
            <details className="border-t border-neutral-100 pt-3">
              <summary className="text-xs font-semibold text-neutral-700 cursor-pointer select-none">
                Customize Business Header, Logo &amp; Footer
              </summary>
              <div className="space-y-3 mt-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={bizName}
                    onChange={(e) => setBizName(e.target.value)}
                    placeholder="Business Name"
                    className={`${inputClass} text-xs`}
                  />
                  <input
                    type="text"
                    value={bizPhone}
                    onChange={(e) => setBizPhone(e.target.value)}
                    placeholder="Phone Number"
                    className={`${inputClass} text-xs`}
                  />
                </div>
                <input
                  type="text"
                  value={bizTagline}
                  onChange={(e) => setBizTagline(e.target.value)}
                  placeholder="Tagline"
                  className={`${inputClass} text-xs`}
                />
                <input
                  type="text"
                  value={bizAddress}
                  onChange={(e) => setBizAddress(e.target.value)}
                  placeholder="Address"
                  className={`${inputClass} text-xs`}
                />
                <label className="inline-flex items-center gap-2 text-xs font-medium border border-neutral-300 rounded px-3 py-1.5 cursor-pointer hover:bg-neutral-50">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Custom Logo</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleLogoUpload(e.target.files?.[0] || null)}
                  />
                </label>
                <textarea
                  value={paymentInstructions}
                  onChange={(e) => setPaymentInstructions(e.target.value)}
                  rows={2}
                  placeholder="Payment instructions"
                  className={`${inputClass} text-xs`}
                />
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="Invoice notes"
                  className={`${inputClass} text-xs`}
                />
                <input
                  type="text"
                  value={footer}
                  onChange={(e) => setFooter(e.target.value)}
                  placeholder="Invoice footer text"
                  className={`${inputClass} text-xs`}
                />
              </div>
            </details>

            <div className="flex flex-wrap gap-2 pt-3 border-t border-neutral-200">
              <button type="button" onClick={() => void handleSave()} disabled={busy} className={btnPrimaryClass}>
                <Save className="w-4 h-4" />
                {busy ? 'Saving…' : 'Save Invoice'}
              </button>
              <button
                type="button"
                onClick={() => {
                  exportInvoicePdf(previewInvoice, previewSettings, logoDataUrl);
                  notify('Invoice PDF downloaded.');
                }}
                className={btnSecondaryClass}
              >
                <Download className="w-4 h-4" />
                PDF
              </button>
              <button type="button" onClick={() => window.print()} className={btnSecondaryClass}>
                <Printer className="w-4 h-4" />
                Print
              </button>
              <button
                type="button"
                onClick={() => shareWhatsApp(previewInvoice)}
                className={btnSecondaryClass}
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </button>
            </div>
          </div>

          {/* Live Monochrome Printable Invoice Preview */}
          <div className="xl:col-span-7 print-surface border border-neutral-200 rounded-lg bg-white overflow-hidden">
            <div className="h-2 bg-neutral-950" />
            <div className="p-7 sm:p-9 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-neutral-200 pb-6">
                <div className="flex items-start gap-3.5">
                  <BrandMark logoDataUrl={logoDataUrl} size={46} />
                  <div>
                    <h3 className="font-display text-2xl font-bold tracking-tight text-neutral-950 leading-none">
                      {bizName || 'MZ HOSIERY'}
                    </h3>
                    <p className="text-xs text-neutral-600 mt-1.5">
                      {bizTagline || 'Sportswear & Clothing Manufacturing'}
                    </p>
                    {(bizPhone || bizAddress) && (
                      <p className="text-xs text-neutral-500 mt-1">
                        {[bizPhone, bizAddress].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                </div>
                <div className="sm:text-right">
                  <p className="font-display text-lg font-bold tracking-wide text-neutral-950">
                    {invoiceTitle || 'INVOICE'}
                  </p>
                  <p className="font-mono text-xs text-neutral-700 mt-1.5">#{invoiceNumber}</p>
                  <p className="text-xs text-neutral-500 mt-0.5">Date: {formatShortDate(invoiceDate)}</p>
                  {dueDate && (
                    <p className="text-xs text-neutral-500">Due: {formatShortDate(dueDate)}</p>
                  )}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-neutral-500 tracking-wide">BILL TO</p>
                <p className="font-display text-base font-semibold text-neutral-950 mt-1">
                  {customerName || 'Select a customer'}
                </p>
                {customerBusiness && <p className="text-xs text-neutral-700">{customerBusiness}</p>}
                {customerPhone && <p className="font-mono text-xs text-neutral-600 mt-0.5">{customerPhone}</p>}
                {customerAddress && <p className="text-xs text-neutral-500 mt-0.5">{customerAddress}</p>}
              </div>

              <div className="border border-neutral-200 rounded overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-neutral-950 text-white text-xs text-left">
                      <th className="py-2.5 px-3 font-medium w-10 text-center">#</th>
                      <th className="py-2.5 px-3 font-medium">Product / Description</th>
                      <th className="py-2.5 px-3 font-medium text-right w-16">Qty</th>
                      <th className="py-2.5 px-3 font-medium text-right w-28">Rate</th>
                      <th className="py-2.5 px-3 font-medium text-right w-32">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {items.map((item, idx) => (
                      <tr key={item.id}>
                        <td className="py-2.5 px-3 text-center font-mono text-xs text-neutral-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="text-xs font-medium text-neutral-950">
                            {item.productName || '—'}
                          </p>
                          {item.description && (
                            <p className="text-[11px] text-neutral-500">{item.description}</p>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                          {item.quantity}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                          {formatMoney(Number(item.rate) || 0, sym)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs font-medium tabular-nums">
                          {formatMoney((Number(item.quantity) || 0) * (Number(item.rate) || 0), sym)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid sm:grid-cols-2 gap-6 items-start">
                <div className="space-y-3 text-xs text-neutral-600">
                  {paymentInstructions && (
                    <div>
                      <p className="font-semibold text-neutral-900 mb-0.5">Payment Instructions</p>
                      <p>{paymentInstructions}</p>
                    </div>
                  )}
                  {notes && (
                    <div>
                      <p className="font-semibold text-neutral-900 mb-0.5">Notes</p>
                      <p>{notes}</p>
                    </div>
                  )}
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-neutral-600">Invoice Subtotal</span>
                    <span className="font-mono tabular-nums">{formatMoney(subtotal, sym)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-600">Previous Balance</span>
                    <span className="font-mono tabular-nums">{formatMoney(prevBalNum, sym)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-neutral-200 font-medium">
                    <span>Total Due</span>
                    <span className="font-mono tabular-nums">{formatMoney(subtotal + prevBalNum, sym)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Payment Received</span>
                    <span className="font-mono tabular-nums">- {formatMoney(paidNum, sym)}</span>
                  </div>
                  <div className="flex justify-between items-center bg-neutral-950 text-white px-3.5 py-2.5 rounded mt-2">
                    <span className="font-semibold text-xs">Remaining Balance</span>
                    <span className="font-mono font-bold tabular-nums">
                      {formatMoney(remainingBalance, sym)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-200 text-center text-[11px] text-neutral-500">
                {footer || `Thank you for your business — ${bizName || 'MZ HOSIERY'}`}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={archiveSearch}
                onChange={(e) => setArchiveSearch(e.target.value)}
                placeholder="Search invoice # or customer…"
                className={`${inputClass} pl-9`}
              />
            </div>
            <select
              value={archiveCustomer}
              onChange={(e) => setArchiveCustomer(e.target.value)}
              className={inputClass}
            >
              <option value="all">All Customers</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={archiveFrom}
              onChange={(e) => setArchiveFrom(e.target.value)}
              className={inputClass}
            />
            <input
              type="date"
              value={archiveTo}
              onChange={(e) => setArchiveTo(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="border border-neutral-200 rounded-lg bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500 bg-neutral-50">
                    <th className="py-3 px-4 font-medium">Invoice #</th>
                    <th className="py-3 px-3 font-medium">Date</th>
                    <th className="py-3 px-3 font-medium">Customer</th>
                    <th className="py-3 px-3 font-medium text-right">Subtotal</th>
                    <th className="py-3 px-3 font-medium text-right">Remaining</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredArchive.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-neutral-500">
                        No saved invoices found.
                      </td>
                    </tr>
                  ) : (
                    filteredArchive.map((inv) => (
                      <tr key={inv.id} className="hover:bg-neutral-50/70">
                        <td className="py-3 px-4 font-mono text-xs font-medium">{inv.invoiceNumber}</td>
                        <td className="py-3 px-3 font-mono text-xs text-neutral-600">
                          {formatShortDate(inv.invoiceDate)}
                        </td>
                        <td className="py-3 px-3 font-medium">{inv.customerName}</td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                          {formatMoney(inv.subtotal, sym)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs font-semibold tabular-nums">
                          {formatMoney(inv.remainingBalance, sym)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => loadInvoiceToBuilder(inv)}
                              className="p-1.5 text-neutral-500 hover:text-neutral-950 rounded cursor-pointer"
                              title="Open / Edit"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => exportInvoicePdf(inv, settings, logoDataUrl)}
                              className="p-1.5 text-neutral-500 hover:text-neutral-950 rounded cursor-pointer"
                              title="Download PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => shareWhatsApp(inv)}
                              className="p-1.5 text-neutral-500 hover:text-neutral-950 rounded cursor-pointer"
                              title="Share on WhatsApp"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(inv)}
                              className="p-1.5 text-neutral-400 hover:text-red-700 rounded cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Invoice"
        message={deleting ? `Delete saved invoice ${deleting.invoiceNumber} for ${deleting.customerName}?` : ''}
        onConfirm={() => {
          if (!deleting) return;
          void deleteInvoice(deleting.id).then(() => {
            notify(`Deleted invoice ${deleting.invoiceNumber}.`);
            setDeleting(null);
          });
        }}
      />
    </div>
  );
}
