import React, { useState } from 'react';
import {
  Cloud,
  Download,
  FileSpreadsheet,
  FileText,
  Upload,
} from 'lucide-react';
import { BackupPayload } from '../types';
import { useBusiness } from '../context/BusinessContext';
import { buildCustomerLedger } from '../lib/accounting';
import {
  downloadJsonBackup,
  exportBusinessWorkbookExcel,
  exportStatementPdf,
} from '../lib/exports';
import { formatShortDate } from '../lib/format';
import { btnPrimaryClass, btnSecondaryClass, ConfirmDialog, inputClass } from '../components/ui/Modal';

export function BackupRestorePage() {
  const {
    settings,
    customers,
    orders,
    payments,
    invoices,
    expenses,
    buildBackupPayload,
    recordBackupTimestamp,
    restoreFromBackup,
    notify,
  } = useBusiness();

  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [statementCustomerId, setStatementCustomerId] = useState('');

  const handleManualBackup = async () => {
    const payload = buildBackupPayload();
    downloadJsonBackup(payload);
    await recordBackupTimestamp();
    notify('Complete JSON backup downloaded.');
  };

  const handleExcelExport = () => {
    exportBusinessWorkbookExcel({
      settings,
      customers,
      orders,
      payments,
      invoices,
      expenses,
    });
    notify('Complete Excel workbook (.xlsx) exported.');
  };

  const handlePickRestoreFile = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as BackupPayload;
        if (!parsed || !Array.isArray(parsed.customers) || !Array.isArray(parsed.orders)) {
          notify('Invalid backup file format.', 'error');
          return;
        }
        setPendingRestore(parsed);
      } catch {
        notify('Could not parse backup JSON file.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setRestoring(true);
    try {
      await restoreFromBackup(pendingRestore);
      setPendingRestore(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Restore failed.', 'error');
    } finally {
      setRestoring(false);
    }
  };

  const handleStatementPdf = () => {
    const cust = customers.find((c) => c.id === statementCustomerId);
    if (!cust) {
      notify('Select a customer first.', 'error');
      return;
    }
    const ledger = buildCustomerLedger(cust, orders, payments);
    exportStatementPdf('Customer Statement', 'Complete Account History', cust, ledger.entries, ledger, settings);
    notify(`Statement PDF downloaded for ${cust.name}.`);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-950">
          Backup &amp; Restore
        </h1>
        <p className="text-sm text-neutral-500 mt-0.5">
          Cloud-persisted database protection, manual backups, Excel export, and safe restore
        </p>
      </div>

      {/* Cloud Storage Status */}
      <section className="border border-neutral-200 rounded-lg p-6 bg-white flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 bg-neutral-950 text-white rounded-md shrink-0">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Automatic Cloud Saving Active
            </h2>
            <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
              Every customer, order, payment, invoice, and expense is saved automatically to your private Firebase Firestore database under your verified Google account. Refreshing or closing the browser will not lose your records.
            </p>
            <p className="text-xs text-neutral-500 mt-2">
              Current records: {customers.length} customers · {orders.length} orders ·{' '}
              {payments.length} payments · {invoices.length} invoices · {expenses.length} expenses
            </p>
            <p className="text-xs text-neutral-500 mt-1">
              Last manual backup downloaded:{' '}
              {settings.lastBackupAt
                ? `${formatShortDate(settings.lastBackupAt.slice(0, 10))}`
                : 'Not downloaded yet'}
            </p>
          </div>
        </div>
      </section>

      {/* Backup & Export Actions */}
      <div className="grid sm:grid-cols-2 gap-5">
        <section className="border border-neutral-200 rounded-lg p-6 bg-white flex flex-col justify-between gap-4">
          <div>
            <Download className="w-5 h-5 text-neutral-950 mb-3" />
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Manual Full Backup (JSON)
            </h2>
            <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
              Download a complete portable snapshot of all customers, orders, payments, invoices, expenses, business settings, and your uploaded logo.
            </p>
          </div>
          <button type="button" onClick={() => void handleManualBackup()} className={btnPrimaryClass}>
            <Download className="w-4 h-4" />
            Download Backup File
          </button>
        </section>

        <section className="border border-neutral-200 rounded-lg p-6 bg-white flex flex-col justify-between gap-4">
          <div>
            <FileSpreadsheet className="w-5 h-5 text-neutral-950 mb-3" />
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Export Complete Data to Excel
            </h2>
            <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
              Creates a multi-sheet <span className="font-mono text-xs">.xlsx</span> workbook containing separate tabs for Customers, Orders, Order Items, Payments, Invoices, and Expenses.
            </p>
          </div>
          <button type="button" onClick={handleExcelExport} className={btnSecondaryClass}>
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel (.xlsx)
          </button>
        </section>

        <section className="border border-neutral-200 rounded-lg p-6 bg-white flex flex-col justify-between gap-4">
          <div>
            <Upload className="w-5 h-5 text-neutral-950 mb-3" />
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Restore Data From Backup
            </h2>
            <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
              Upload a previously downloaded MZ HOSIERY <span className="font-mono text-xs">.json</span> backup file. You will see a summary and confirm before records are restored.
            </p>
          </div>
          <label className={btnSecondaryClass}>
            <Upload className="w-4 h-4" />
            <span>Select Backup JSON</span>
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                handlePickRestoreFile(e.target.files?.[0] || null);
                e.target.value = '';
              }}
            />
          </label>
        </section>

        <section className="border border-neutral-200 rounded-lg p-6 bg-white flex flex-col justify-between gap-4">
          <div>
            <FileText className="w-5 h-5 text-neutral-950 mb-3" />
            <h2 className="font-display text-base font-semibold text-neutral-950">
              Export Customer Statement (PDF)
            </h2>
            <p className="text-sm text-neutral-600 mt-1">
              Select a party to download their full black-and-white ledger statement PDF.
            </p>
          </div>
          <div className="flex gap-2">
            <select
              value={statementCustomerId}
              onChange={(e) => setStatementCustomerId(e.target.value)}
              className={`${inputClass} flex-1`}
            >
              <option value="">Choose customer…</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.customerCode})
                </option>
              ))}
            </select>
            <button type="button" onClick={handleStatementPdf} className={btnSecondaryClass}>
              PDF
            </button>
          </div>
        </section>
      </div>

      {/* Honest Data Notes */}
      <section className="border border-neutral-200 rounded-lg p-5 bg-neutral-50 text-xs text-neutral-600 space-y-1.5 leading-relaxed">
        <p className="font-semibold text-neutral-900">Important Backup Notes</p>
        <p>
          1. Keep a weekly JSON backup file saved offline on your computer or USB drive in case of accidental record deletion.
        </p>
        <p>
          2. Your uploaded custom business logo is cached in browser storage (to keep the cloud database fast) and is also embedded inside every JSON backup file you download.
        </p>
      </section>

      <ConfirmDialog
        open={Boolean(pendingRestore)}
        onClose={() => setPendingRestore(null)}
        title="Restore From Backup File?"
        confirmLabel="Restore Data"
        busy={restoring}
        message={
          pendingRestore
            ? `This backup (${pendingRestore.exportedAt ? formatShortDate(pendingRestore.exportedAt.slice(0, 10)) : 'unknown date'}) contains ${pendingRestore.customers.length} customers, ${pendingRestore.orders.length} orders, ${pendingRestore.payments.length} payments, ${pendingRestore.invoices.length} invoices, and ${pendingRestore.expenses.length} expenses. Existing records with matching IDs will be updated.`
            : ''
        }
        onConfirm={() => void handleConfirmRestore()}
      />
    </div>
  );
}
