export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function startOfWeekIso(dateStr?: string): string {
  const base = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
  const day = base.getDay(); // 0=Sun, 1=Mon
  const diff = day === 0 ? -6 : 1 - day; // Week starts Monday
  base.setDate(base.getDate() + diff);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function endOfWeekIso(startIso: string): string {
  const base = new Date(`${startIso}T00:00:00`);
  base.setDate(base.getDate() + 6);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(dateStr: string, days: number): string {
  const base = new Date(`${dateStr}T00:00:00`);
  base.setDate(base.getDate() + days);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthKey(): string {
  return todayIso().slice(0, 7);
}

export function currentYear(): number {
  return new Date().getFullYear();
}

export function formatMoney(amount: number, symbol = 'Rs.'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = Math.abs(Math.round(safe)).toLocaleString('en-PK');
  return safe < 0 ? `-${symbol} ${formatted}` : `${symbol} ${formatted}`;
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return Math.round(safe).toLocaleString('en-PK');
}

export function formatShortDate(iso: string): string {
  if (!iso || iso.length < 10) return '—';
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function monthName(monthIndexZeroBased: number): string {
  const names = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  return names[monthIndexZeroBased] || '';
}

export function shortMonthName(monthIndexZeroBased: number): string {
  const names = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return names[monthIndexZeroBased] || '';
}

export function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function formatSequence(prefix: string, seq: number): string {
  const cleanPrefix = (prefix || 'ID').replace(/[^a-zA-Z0-9\-]/g, '').toUpperCase();
  return `${cleanPrefix}-${String(Math.max(1, Math.floor(seq))).padStart(4, '0')}`;
}

export function normalizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `92${digits.slice(1)}`;
  }
  return digits;
}

export async function hashPasscode(code: string): Promise<string> {
  const enc = new TextEncoder().encode(`mzhosiery::${code}`);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function clampStr(value: string, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

export function statusTextClass(status: string): string {
  switch (status) {
    case 'Completed':
    case 'Ready':
    case 'Delivered':
    case 'Active':
    case 'Paid':
      return 'text-emerald-700';
    case 'Pending':
    case 'In Production':
    case 'Partial':
      return 'text-amber-700';
    case 'Cancelled':
    case 'Overdue':
    case 'Inactive':
      return 'text-red-700';
    default:
      return 'text-neutral-600';
  }
}

export function csvEscape(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
