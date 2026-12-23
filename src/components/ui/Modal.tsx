import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export function BrandMark({
  logoDataUrl,
  size = 34,
  inverted = false,
}: {
  logoDataUrl?: string | null;
  size?: number;
  inverted?: boolean;
}) {
  if (logoDataUrl) {
    return (
      <img
        src={logoDataUrl}
        alt="MZ HOSIERY logo"
        referrerPolicy="no-referrer"
        style={{ width: size, height: size }}
        className="rounded-md object-contain bg-white border border-neutral-200 shrink-0"
      />
    );
  }
  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-md flex items-center justify-center shrink-0 font-display font-bold tracking-tight text-sm ${
        inverted
          ? 'bg-white text-neutral-950'
          : 'bg-neutral-950 text-white'
      }`}
      aria-hidden="true"
    >
      MZ
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 no-print"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] flex flex-col bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-neutral-200 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-neutral-950 truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-neutral-500 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 text-neutral-500 hover:text-neutral-950 hover:bg-neutral-100 rounded-md transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5 flex-1">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Delete',
  busy = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-sm text-neutral-600 leading-relaxed">{message}</p>
      <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-neutral-200">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="px-4 py-2 text-sm font-medium text-neutral-700 hover:text-neutral-950 border border-neutral-300 rounded-md hover:bg-neutral-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="px-4 py-2 text-sm font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
        >
          {busy ? 'Processing…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}) {
  return (
    <div className="py-14 px-6 text-center border border-dashed border-neutral-300 rounded-lg bg-neutral-50/50">
      <h3 className="font-display text-base font-semibold text-neutral-950">{title}</h3>
      <p className="text-sm text-neutral-500 mt-1.5 max-w-md mx-auto">{description}</p>
      {(actionLabel || secondaryLabel) && (
        <div className="flex items-center justify-center gap-3 mt-5 flex-wrap">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="px-4 py-2 text-sm font-medium bg-neutral-950 text-white rounded-md hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="px-4 py-2 text-sm font-medium border border-neutral-300 bg-white text-neutral-900 rounded-md hover:bg-neutral-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function FieldLabel({
  children,
  required,
}: {
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label className="block text-xs font-medium text-neutral-700 mb-1.5">
      {children}
      {required && <span className="text-red-700 ml-0.5">*</span>}
    </label>
  );
}

export const inputClass =
  'w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-950 focus:border-neutral-950 transition-shadow';

export const btnPrimaryClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium bg-neutral-950 text-white rounded-md hover:bg-neutral-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0';

export const btnSecondaryClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium bg-white text-neutral-900 border border-neutral-300 rounded-md hover:bg-neutral-50 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0';
