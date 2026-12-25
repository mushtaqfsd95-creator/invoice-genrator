import React, { useEffect, useState } from 'react';
import { Check, Lock, LogOut, Pencil, Plus, RotateCcw, Save, Trash2, Upload, X } from 'lucide-react';
import { PRODUCT_SUGGESTIONS } from '../types';
import { useBusiness } from '../context/BusinessContext';
import { hashPasscode } from '../lib/format';
import {
  BrandMark,
  btnPrimaryClass,
  btnSecondaryClass,
  FieldLabel,
  inputClass,
} from '../components/ui/Modal';

export function SettingsPage() {
  const {
    user,
    settings,
    logoDataUrl,
    saveLogo,
    saveSettings,
    lockNow,
    logout,
    notify,
  } = useBusiness();

  const [businessName, setBusinessName] = useState(settings.businessName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp);
  const [email, setEmail] = useState(settings.email);
  const [currency, setCurrency] = useState(settings.currency);
  const [currencySymbol, setCurrencySymbol] = useState(settings.currencySymbol);
  const [invoiceTitle, setInvoiceTitle] = useState(settings.invoiceTitle);
  const [invoicePrefix, setInvoicePrefix] = useState(settings.invoicePrefix);
  const [orderPrefix, setOrderPrefix] = useState(settings.orderPrefix);
  const [customerPrefix, setCustomerPrefix] = useState(settings.customerPrefix);
  const [paymentPrefix, setPaymentPrefix] = useState(settings.paymentPrefix);
  const [nextInvoiceSeq, setNextInvoiceSeq] = useState(String(settings.nextInvoiceSeq));
  const [nextOrderSeq, setNextOrderSeq] = useState(String(settings.nextOrderSeq));
  const [defaultInvoiceNotes, setDefaultInvoiceNotes] = useState(settings.defaultInvoiceNotes);
  const [defaultPaymentInstructions, setDefaultPaymentInstructions] = useState(
    settings.defaultPaymentInstructions
  );
  const [defaultInvoiceFooter, setDefaultInvoiceFooter] = useState(settings.defaultInvoiceFooter);
  const [businessInfo, setBusinessInfo] = useState(settings.businessInfo);
  const [busy, setBusy] = useState(false);

  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [passBusy, setPassBusy] = useState(false);

  const [newProduct, setNewProduct] = useState('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [productBusy, setProductBusy] = useState(false);

  const productList = Array.isArray(settings.productList)
    ? settings.productList
    : PRODUCT_SUGGESTIONS;

  useEffect(() => {
    setBusinessName(settings.businessName);
    setTagline(settings.tagline);
    setAddress(settings.address);
    setPhone(settings.phone);
    setWhatsapp(settings.whatsapp);
    setEmail(settings.email);
    setCurrency(settings.currency);
    setCurrencySymbol(settings.currencySymbol);
    setInvoiceTitle(settings.invoiceTitle);
    setInvoicePrefix(settings.invoicePrefix);
    setOrderPrefix(settings.orderPrefix);
    setCustomerPrefix(settings.customerPrefix);
    setPaymentPrefix(settings.paymentPrefix);
    setNextInvoiceSeq(String(settings.nextInvoiceSeq));
    setNextOrderSeq(String(settings.nextOrderSeq));
    setDefaultInvoiceNotes(settings.defaultInvoiceNotes);
    setDefaultPaymentInstructions(settings.defaultPaymentInstructions);
    setDefaultInvoiceFooter(settings.defaultInvoiceFooter);
    setBusinessInfo(settings.businessInfo);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveSettings({
        businessName,
        tagline,
        address,
        phone,
        whatsapp,
        email,
        currency,
        currencySymbol,
        invoiceTitle,
        invoicePrefix,
        orderPrefix,
        customerPrefix,
        paymentPrefix,
        nextInvoiceSeq: Math.max(1, Number(nextInvoiceSeq) || 1),
        nextOrderSeq: Math.max(1, Number(nextOrderSeq) || 1),
        defaultInvoiceNotes,
        defaultPaymentInstructions,
        defaultInvoiceFooter,
        businessInfo,
      });
      notify('Business settings saved.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setBusy(false);
    }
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
        notify('Business logo saved.');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSetPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPasscode.length < 4) {
      notify('Passcode must be at least 4 characters.', 'error');
      return;
    }
    if (newPasscode !== confirmPasscode) {
      notify('Passcodes do not match.', 'error');
      return;
    }
    setPassBusy(true);
    try {
      const hash = await hashPasscode(newPasscode);
      await saveSettings({ lockPasscodeHash: hash });
      if (user) {
        sessionStorage.setItem(`mzhosiery_unlocked_${user.uid}`, '1');
      }
      setNewPasscode('');
      setConfirmPasscode('');
      notify('Shop screen-lock passcode enabled.');
    } finally {
      setPassBusy(false);
    }
  };

  const handleDisablePasscode = async () => {
    setPassBusy(true);
    try {
      await saveSettings({ lockPasscodeHash: '' });
      notify('Screen-lock passcode removed.');
    } finally {
      setPassBusy(false);
    }
  };

  const persistProductList = async (nextList: string[], successMsg: string) => {
    setProductBusy(true);
    try {
      await saveSettings({ productList: nextList });
      notify(successMsg);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update product list.', 'error');
    } finally {
      setProductBusy(false);
    }
  };

  const handleAddProduct = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = newProduct.trim();
    if (!cleaned) return;
    if (productList.length >= 100) {
      notify('Maximum 100 products allowed in the list.', 'error');
      return;
    }
    if (productList.some((p) => p.toLowerCase() === cleaned.toLowerCase())) {
      notify('This product is already in the list.', 'error');
      return;
    }
    await persistProductList([...productList, cleaned], `Added "${cleaned}" to product list.`);
    setNewProduct('');
  };

  const handleSaveEditProduct = async (idx: number) => {
    const cleaned = editingValue.trim();
    if (!cleaned) {
      notify('Product name cannot be empty.', 'error');
      return;
    }
    if (productList.some((p, i) => i !== idx && p.toLowerCase() === cleaned.toLowerCase())) {
      notify('Another product with this name already exists.', 'error');
      return;
    }
    const nextList = productList.map((p, i) => (i === idx ? cleaned : p));
    await persistProductList(nextList, 'Product name updated.');
    setEditingIdx(null);
    setEditingValue('');
  };

  const handleDeleteProduct = async (idx: number) => {
    const target = productList[idx];
    const nextList = productList.filter((_, i) => i !== idx);
    await persistProductList(nextList, `Removed "${target}" from product list.`);
    if (editingIdx === idx) {
      setEditingIdx(null);
      setEditingValue('');
    }
  };

  const handleResetProducts = async () => {
    setEditingIdx(null);
    setEditingValue('');
    await persistProductList([...PRODUCT_SUGGESTIONS], 'Product list reset to defaults.');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-950">
          Business Settings
        </h1>
        <p className="text-sm text-neutral-500 mt-0.5">
          Manage branding, logo, currency, invoice numbering, and security lock
        </p>
      </div>

      {/* Business Logo */}
      <section className="border border-neutral-200 rounded-lg p-6 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <BrandMark logoDataUrl={logoDataUrl} size={56} />
          <div>
            <h2 className="font-display text-sm font-semibold text-neutral-950">
              Business Logo
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Displayed in sidebar, printable invoices, and exported PDFs.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label className={btnSecondaryClass}>
            <Upload className="w-4 h-4" />
            <span>Upload Logo</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleLogoUpload(e.target.files?.[0] || null)}
            />
          </label>
          {logoDataUrl && (
            <button
              type="button"
              onClick={() => {
                saveLogo(null);
                notify('Logo removed.');
              }}
              className={btnSecondaryClass}
            >
              <Trash2 className="w-4 h-4" />
              Remove
            </button>
          )}
        </div>
      </section>

      {/* Main Business Details Form */}
      <form onSubmit={handleSave} className="border border-neutral-200 rounded-lg p-6 bg-white space-y-5">
        <h2 className="font-display text-base font-semibold text-neutral-950 border-b border-neutral-200 pb-3">
          Business Profile
        </h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel required>Business Name</FieldLabel>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <FieldLabel>Tagline</FieldLabel>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel>Phone Number</FieldLabel>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClass}
              placeholder="0300-0000000"
            />
          </div>
          <div>
            <FieldLabel>WhatsApp Number</FieldLabel>
            <input
              type="text"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className={inputClass}
              placeholder="0300-0000000"
            />
          </div>
          <div>
            <FieldLabel>Email Address</FieldLabel>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Currency Code</FieldLabel>
              <input
                type="text"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <FieldLabel>Symbol</FieldLabel>
              <input
                type="text"
                value={currencySymbol}
                onChange={(e) => setCurrencySymbol(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>
        </div>

        <div>
          <FieldLabel>Business Address</FieldLabel>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <FieldLabel>Business Information</FieldLabel>
          <textarea
            value={businessInfo}
            onChange={(e) => setBusinessInfo(e.target.value)}
            rows={2}
            className={inputClass}
          />
        </div>

        <h2 className="font-display text-base font-semibold text-neutral-950 border-b border-neutral-200 pb-3 pt-2">
          Invoice Format &amp; Numbering
        </h2>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <FieldLabel>Default Invoice Title</FieldLabel>
            <input
              type="text"
              value={invoiceTitle}
              onChange={(e) => setInvoiceTitle(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel>Invoice Prefix</FieldLabel>
            <input
              type="text"
              value={invoicePrefix}
              onChange={(e) => setInvoicePrefix(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <FieldLabel>Next Invoice #</FieldLabel>
            <input
              type="number"
              min="1"
              value={nextInvoiceSeq}
              onChange={(e) => setNextInvoiceSeq(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <FieldLabel>Order Prefix</FieldLabel>
            <input
              type="text"
              value={orderPrefix}
              onChange={(e) => setOrderPrefix(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <FieldLabel>Next Order #</FieldLabel>
            <input
              type="number"
              min="1"
              value={nextOrderSeq}
              onChange={(e) => setNextOrderSeq(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Cust. Prefix</FieldLabel>
              <input
                type="text"
                value={customerPrefix}
                onChange={(e) => setCustomerPrefix(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <FieldLabel>Pay Prefix</FieldLabel>
              <input
                type="text"
                value={paymentPrefix}
                onChange={(e) => setPaymentPrefix(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>
        </div>

        <div>
          <FieldLabel>Default Payment Instructions</FieldLabel>
          <textarea
            value={defaultPaymentInstructions}
            onChange={(e) => setDefaultPaymentInstructions(e.target.value)}
            rows={2}
            className={inputClass}
          />
        </div>
        <div>
          <FieldLabel>Default Invoice Notes</FieldLabel>
          <textarea
            value={defaultInvoiceNotes}
            onChange={(e) => setDefaultInvoiceNotes(e.target.value)}
            rows={2}
            className={inputClass}
          />
        </div>
        <div>
          <FieldLabel>Default Invoice Footer</FieldLabel>
          <input
            type="text"
            value={defaultInvoiceFooter}
            onChange={(e) => setDefaultInvoiceFooter(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="pt-2">
          <button type="submit" disabled={busy} className={btnPrimaryClass}>
            <Save className="w-4 h-4" />
            {busy ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Editable Product List */}
      <section className="border border-neutral-200 rounded-lg p-6 bg-white space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-3">
          <div>
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Product List ({productList.length}/100)
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Customize the dropdown list shown in the Invoice Product Description box and Order form.
            </p>
          </div>
          <button
            type="button"
            disabled={productBusy}
            onClick={() => void handleResetProducts()}
            className={btnSecondaryClass}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Default
          </button>
        </div>

        <form onSubmit={handleAddProduct} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={newProduct}
            onChange={(e) => setNewProduct(e.target.value)}
            placeholder="Add new product name (e.g. Sublimation Jersey)…"
            maxLength={120}
            className={`${inputClass} flex-1`}
          />
          <button type="submit" disabled={productBusy || !newProduct.trim()} className={btnPrimaryClass}>
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        </form>

        {productList.length === 0 ? (
          <p className="text-xs text-neutral-500 py-4 text-center border border-dashed border-neutral-200 rounded-md">
            No products in the list yet. Add a product above or click Reset to Default.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-200 border border-neutral-200 rounded-md max-h-80 overflow-y-auto">
            {productList.map((prod, idx) => (
              <li
                key={`${prod}-${idx}`}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white hover:bg-neutral-50/70"
              >
                {editingIdx === idx ? (
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      type="text"
                      value={editingValue}
                      onChange={(e) => setEditingValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleSaveEditProduct(idx);
                        } else if (e.key === 'Escape') {
                          setEditingIdx(null);
                          setEditingValue('');
                        }
                      }}
                      maxLength={120}
                      autoFocus
                      className={`${inputClass} py-1 text-xs flex-1`}
                    />
                    <button
                      type="button"
                      disabled={productBusy}
                      onClick={() => void handleSaveEditProduct(idx)}
                      className="p-1.5 text-neutral-900 hover:bg-neutral-200 rounded cursor-pointer"
                      aria-label="Save product name"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingIdx(null);
                        setEditingValue('');
                      }}
                      className="p-1.5 text-neutral-500 hover:bg-neutral-200 rounded cursor-pointer"
                      aria-label="Cancel edit"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="text-sm text-neutral-900">{prod}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={productBusy}
                        onClick={() => {
                          setEditingIdx(idx);
                          setEditingValue(prod);
                        }}
                        className="p-1.5 text-neutral-500 hover:text-neutral-950 rounded cursor-pointer"
                        aria-label={`Edit ${prod}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={productBusy}
                        onClick={() => void handleDeleteProduct(idx)}
                        className="p-1.5 text-neutral-400 hover:text-red-700 rounded cursor-pointer"
                        aria-label={`Delete ${prod}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Screen Lock Passcode */}
      <section className="border border-neutral-200 rounded-lg p-6 bg-white space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 pb-3">
          <div>
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Shop Screen Lock Passcode
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Optional PIN/passcode to lock the dashboard on a shared shop computer. Your cloud account remains secured by Google Sign-In.
            </p>
          </div>
          {settings.lockPasscodeHash && (
            <button type="button" onClick={lockNow} className={btnSecondaryClass}>
              <Lock className="w-4 h-4" />
              Lock Screen Now
            </button>
          )}
        </div>

        <form onSubmit={handleSetPasscode} className="grid sm:grid-cols-3 gap-3 items-end">
          <div>
            <FieldLabel>
              {settings.lockPasscodeHash ? 'New Passcode' : 'Set Passcode'}
            </FieldLabel>
            <input
              type="password"
              value={newPasscode}
              onChange={(e) => setNewPasscode(e.target.value)}
              placeholder="Min 4 characters"
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel>Confirm Passcode</FieldLabel>
            <input
              type="password"
              value={confirmPasscode}
              onChange={(e) => setConfirmPasscode(e.target.value)}
              placeholder="Repeat passcode"
              className={inputClass}
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={passBusy} className={btnPrimaryClass}>
              {settings.lockPasscodeHash ? 'Update' : 'Enable Lock'}
            </button>
            {settings.lockPasscodeHash && (
              <button
                type="button"
                disabled={passBusy}
                onClick={() => void handleDisablePasscode()}
                className={btnSecondaryClass}
              >
                Disable
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Signed-in Account */}
      <section className="border border-neutral-200 rounded-lg p-6 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-neutral-500">Signed-in Cloud Account</p>
          <p className="text-sm font-medium text-neutral-950 mt-0.5">
            {user?.displayName || 'Business Owner'} · {user?.email}
          </p>
        </div>
        <button type="button" onClick={() => void logout()} className={btnSecondaryClass}>
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </section>
    </div>
  );
}
