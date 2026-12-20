export function naira(amount: number | null | undefined) {
  if (amount == null) return '—';
  return '₦' + amount.toLocaleString('en-NG', { maximumFractionDigits: 0 });
}

export function distance(m: number) {
  return m < 1000 ? `${m} m away` : `${(m / 1000).toFixed(1)} km away`;
}

export function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  if (diff < 172800) return 'Yesterday';
  return new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
}

export function clock(iso: string) {
  return new Date(iso).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', hour12: false });
}

/** Parse "₦25,000" / "25000" into a number, or null. */
export function parseNaira(text: string) {
  const n = Number(text.replace(/[^\d]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Normalise a Nigerian phone number to E.164 (+234…). */
export function toE164(raw: string) {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('234')) return '+' + digits;
  if (digits.startsWith('0')) return '+234' + digits.slice(1);
  return '+234' + digits;
}

export function isValidNgPhone(raw: string) {
  return /^\+234[789][01]\d{8}$/.test(toE164(raw));
}

export const LAGOS_AREAS = [
  'Yaba, Lagos',
  'Surulere, Lagos',
  'Ikeja, Lagos',
  'Lekki, Lagos',
  'Victoria Island, Lagos',
  'Ikoyi, Lagos',
  'Gbagada, Lagos',
  'Ajah, Lagos',
];

/** "Aug 2026" */
export function monthYear(iso: string) {
  const d = new Date(iso);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getFullYear()}`;
}
