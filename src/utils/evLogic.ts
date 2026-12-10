// src/utils/evLogic.ts
// Pure business logic, calculators, validators, and sanitizers for EV Hub

export interface VehicleFilterCriteria {
  search?: string;
  vehicleType?: string;
  city?: string;
  portType?: string;
  maxPrice?: number;
  minBatteryHealth?: number;
  sortBy?: 'newest' | 'price_asc' | 'price_desc' | 'range_desc';
}

export interface FilterableVehicle {
  vehicleId: number;
  brand: string;
  model: string;
  vehicleType: string;
  city: string;
  chargingPortType: string;
  price: number;
  rangeKm: number | null;
  batteryHealthPercent: number | null;
  manufactureYear: number;
  listedOn: string;
}

export function formatINR(amount: number | string): string {
  const num = typeof amount === 'string' ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function calculateAdTotalPrice(dailyPrice: number, durationDays: number): number {
  if (!Number.isFinite(dailyPrice) || dailyPrice < 0) return 0;
  const days = Math.max(1, Math.min(365, Math.floor(durationDays)));
  return Number((dailyPrice * days).toFixed(2));
}

export function computeCampaignWindow(startDateIso: string, durationDays: number): {
  startDate: string;
  endDate: string;
} {
  const safeDays = Math.max(1, Math.min(365, Math.floor(durationDays)));
  const start = new Date(`${startDateIso}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) {
    const fallback = new Date();
    const s = fallback.toISOString().slice(0, 10);
    const e = new Date(fallback.getTime() + safeDays * 86400000).toISOString().slice(0, 10);
    return { startDate: s, endDate: e };
  }
  const end = new Date(start.getTime() + safeDays * 86400000);
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
}

export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export function filterAndSortVehicles<T extends FilterableVehicle>(
  vehicles: T[],
  criteria: VehicleFilterCriteria,
): T[] {
  const q = (criteria.search ?? '').trim().toLowerCase();
  const typeFilter = (criteria.vehicleType ?? 'all').toLowerCase();
  const cityFilter = (criteria.city ?? 'all').toLowerCase();
  const portFilter = (criteria.portType ?? 'all').toLowerCase();

  const filtered = vehicles.filter((v) => {
    if (typeFilter !== 'all' && v.vehicleType.toLowerCase() !== typeFilter) return false;
    if (cityFilter !== 'all' && v.city.toLowerCase() !== cityFilter) return false;
    if (portFilter !== 'all' && !v.chargingPortType.toLowerCase().includes(portFilter)) return false;
    if (criteria.maxPrice && criteria.maxPrice > 0 && v.price > criteria.maxPrice) return false;
    if (
      criteria.minBatteryHealth &&
      criteria.minBatteryHealth > 0 &&
      (v.batteryHealthPercent ?? 0) < criteria.minBatteryHealth
    ) {
      return false;
    }
    if (q) {
      const hay = `${v.brand} ${v.model} ${v.city} ${v.vehicleType} ${v.chargingPortType}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (criteria.sortBy) {
    case 'price_asc':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'price_desc':
      sorted.sort((a, b) => b.price - a.price);
      break;
    case 'range_desc':
      sorted.sort((a, b) => (b.rangeKm ?? 0) - (a.rangeKm ?? 0));
      break;
    default:
      sorted.sort((a, b) => b.manufactureYear - a.manufactureYear || b.vehicleId - a.vehicleId);
      break;
  }
  return sorted;
}

export function sanitizeImageUrl(url: string | null | undefined, fallback: string): string {
  if (!url || typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function validatePincode(pincode: string): boolean {
  return /^\d{6}$/.test(pincode.trim());
}

export function validatePhoneNo(phone: string): boolean {
  return /^\+?\d{10,13}$/.test(phone.trim().replace(/\s+/g, ''));
}

export function validateIdProof(type: string, value: string): boolean {
  const cleaned = value.trim().toUpperCase();
  if (type === 'aadhaar') {
    return /^\d{12}$/.test(cleaned.replace(/\s+/g, ''));
  }
  if (type === 'pan') {
    return /^[A-Z]{5}\d{4}[A-Z]$/.test(cleaned);
  }
  return false;
}

export function estimateChargingCostINR(batteryKwh: number, tariffPerUnit = 8.5): number {
  if (!Number.isFinite(batteryKwh) || batteryKwh <= 0) return 0;
  return Math.round(batteryKwh * tariffPerUnit);
}

export function formatVehicleTypeLabel(type: string): string {
  switch (type) {
    case 'car':
      return 'Electric Car';
    case 'scooter':
      return 'Electric Scooter';
    case 'bike':
      return 'Electric Bike';
    case 'e_rickshaw':
      return 'E-Rickshaw';
    default:
      return type;
  }
}

export function formatStatusLabel(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}
