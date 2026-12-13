/** CNIC (Pakistan Computerized National Identity Card) helpers. */

export function cleanCnic(value: string): string {
  return value.replace(/\D/g, "").slice(0, 13);
}

/** 13 digits → XXXXX-XXXXXXX-X */
export function formatCnic(value: string): string {
  const d = cleanCnic(value);
  if (d.length <= 5) return d;
  if (d.length <= 12) return `${d.slice(0, 5)}-${d.slice(5)}`;
  return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
}

export const CNIC_PROVINCES: Record<string, string> = {
  "1": "Khyber Pakhtunkhwa",
  "2": "FATA / Merged Districts",
  "3": "Punjab",
  "4": "Sindh",
  "5": "Balochistan",
  "6": "Islamabad Capital Territory",
  "7": "Gilgit-Baltistan / AJK",
};

export function isValidCnic(value: string): boolean {
  const d = cleanCnic(value);
  return d.length === 13 && Boolean(CNIC_PROVINCES[d[0]]);
}

export function provinceFromCnic(value: string): string {
  return CNIC_PROVINCES[cleanCnic(value)[0]] ?? "Unknown";
}

/** NADRA convention: final digit odd → male, even → female. */
export function genderFromCnic(value: string): "Male" | "Female" | null {
  const d = cleanCnic(value);
  if (d.length !== 13) return null;
  return Number(d[12]) % 2 === 1 ? "Male" : "Female";
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function ageFromDob(dob: string | null, onDate?: string | null): number | null {
  if (!dob) return null;
  const birth = new Date(`${dob}T00:00:00Z`);
  const ref = onDate ? new Date(`${onDate}T00:00:00Z`) : new Date();
  if (Number.isNaN(birth.getTime())) return null;
  let age = ref.getUTCFullYear() - birth.getUTCFullYear();
  const m = ref.getUTCMonth() - birth.getUTCMonth();
  if (m < 0 || (m === 0 && ref.getUTCDate() < birth.getUTCDate())) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

export type ExpiryState = "Expired" | "Expiring Soon" | "Valid" | "Unknown";

export function cnicExpiryState(expiry: string | null, warnDays: number): ExpiryState {
  if (!expiry) return "Unknown";
  const exp = new Date(`${expiry}T00:00:00Z`).getTime();
  const now = Date.now();
  if (exp < now) return "Expired";
  if (exp - now <= warnDays * 86400000) return "Expiring Soon";
  return "Valid";
}

/** ISO date → DD-MM-YYYY for reports and profiles. */
export function fmtDate(value: string | null | undefined): string {
  if (!value) return "—";
  const [y, m, d] = value.split("-");
  if (!y || !m || !d) return value;
  return `${d}-${m}-${y}`;
}

export function fmtDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("en-GB", {
    timeZone: "Asia/Karachi",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function pakistanNow(): string {
  return (
    new Date().toLocaleString("en-GB", {
      timeZone: "Asia/Karachi",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }) + " PKT"
  );
}
