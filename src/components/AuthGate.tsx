import React, { useState } from 'react';
import { Lock, LogOut, ShieldCheck } from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import { BrandMark, btnPrimaryClass, inputClass } from './ui/Modal';

export function AuthScreen() {
  const { loginWithGoogle } = useBusiness();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    setBusy(true);
    setError('');
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in was cancelled or failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      {/* Left editorial photography panel */}
      <div className="relative hidden lg:flex flex-col justify-between bg-neutral-950 text-white overflow-hidden">
        <img
          src="/src/assets/images/mzhosiery_atelier_monochrome_1798047362155.jpg"
          alt="MZ HOSIERY sportswear manufacturing floor"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/60" />

        <div className="relative z-10 p-10 flex items-center gap-3">
          <BrandMark size={38} inverted />
          <div>
            <p className="font-display font-bold text-lg tracking-tight leading-none">
              MZ HOSIERY
            </p>
            <p className="text-xs text-neutral-300 mt-1">
              Sportswear &amp; Clothing Manufacturing
            </p>
          </div>
        </div>

        <div className="relative z-10 p-10 max-w-lg">
          <h1 className="font-display text-4xl font-semibold tracking-tight leading-[1.12] [text-wrap:balance]">
            Complete accounting for every stitch, kit, and party account.
          </h1>
          <p className="text-sm text-neutral-300 mt-4 leading-relaxed">
            Manage customers, custom manufacturing orders, partial payments, weekly statements, printable black-and-white invoices, expenses, and annual profit reports in PKR.
          </p>
          <div className="mt-8 pt-6 border-t border-white/15 flex items-center gap-6 text-xs text-neutral-300">
            <span>Cloud-synced records</span>
            <span aria-hidden="true">·</span>
            <span>Excel &amp; PDF exports</span>
            <span aria-hidden="true">·</span>
            <span>PKR accounting</span>
          </div>
        </div>
      </div>

      {/* Right clean sign-in panel */}
      <div className="flex flex-col justify-center items-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-sm">
          <div className="flex items-center gap-3 lg:hidden mb-10">
            <BrandMark size={38} />
            <div>
              <p className="font-display font-bold text-lg tracking-tight leading-none">
                MZ HOSIERY
              </p>
              <p className="text-xs text-neutral-500 mt-1">
                Sportswear Manufacturing
              </p>
            </div>
          </div>

          <h2 className="font-display text-2xl font-semibold tracking-tight text-neutral-950">
            Sign in to your ledger
          </h2>
          <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
            Access your private business database securely. Every customer, order, invoice, and payment is saved strictly under your verified account.
          </p>

          <div className="mt-8">
            <button
              type="button"
              onClick={handleLogin}
              disabled={busy}
              className="w-full flex items-center justify-center gap-3 px-5 py-3 text-sm font-medium bg-neutral-950 text-white rounded-md hover:bg-neutral-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{busy ? 'Opening Sign-In…' : 'Continue with Google'}</span>
            </button>

            {error && (
              <p className="mt-3 text-xs text-red-700 leading-relaxed">{error}</p>
            )}
          </div>

          <div className="mt-10 pt-6 border-t border-neutral-200 space-y-2 text-xs text-neutral-500">
            <p className="font-medium text-neutral-800">Built for daily manufacturing operations</p>
            <p>
              Optional shop screen-lock passcode can be configured inside Business Settings after sign-in.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LockScreen() {
  const { settings, logoDataUrl, unlockWithPasscode, logout } = useBusiness();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const ok = await unlockWithPasscode(code);
    if (!ok) {
      setError('Incorrect passcode. Please try again.');
      setCode('');
    }
    setBusy(false);
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-white flex items-center justify-center p-6">
      <div className="w-full max-w-sm bg-white text-neutral-950 rounded-xl p-8">
        <div className="flex items-center gap-3 mb-6">
          <BrandMark logoDataUrl={logoDataUrl} size={36} />
          <div>
            <p className="font-display font-bold text-base leading-none">
              {settings.businessName || 'MZ HOSIERY'}
            </p>
            <p className="text-xs text-neutral-500 mt-1">Session locked</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Enter Shop Passcode
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className={`${inputClass} pl-9`}
                placeholder="Enter passcode"
                autoFocus
                required
              />
            </div>
            {error && <p className="text-xs text-red-700 mt-1.5">{error}</p>}
          </div>

          <button type="submit" disabled={busy} className={`${btnPrimaryClass} w-full`}>
            {busy ? 'Checking…' : 'Unlock Ledger'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => void logout()}
          className="mt-5 w-full flex items-center justify-center gap-2 text-xs text-neutral-500 hover:text-neutral-950 py-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign out of Google account</span>
        </button>
      </div>
    </div>
  );
}
