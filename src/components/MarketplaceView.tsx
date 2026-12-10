// src/components/MarketplaceView.tsx
import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Heart,
  Search,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type { Advertisement, AuthUser, VehicleListing } from '../types/evhub.ts';
import {
  estimateChargingCostINR,
  filterAndSortVehicles,
  formatINR,
  formatVehicleTypeLabel,
} from '../utils/evLogic.ts';
import { SmartImage } from './SmartImage.tsx';

interface MarketplaceViewProps {
  vehicles: VehicleListing[];
  advertisements: Advertisement[];
  user: AuthUser | null;
  wishlistIds: Set<number>;
  selectedVehicle: VehicleListing | null;
  onSelectVehicle: (v: VehicleListing | null) => void;
  onToggleWishlist: (vehicleId: number) => Promise<void>;
  onPurchaseComplete: () => Promise<void>;
  onOpenAuth: () => void;
}

const VEHICLE_TYPES = [
  { key: 'all', label: 'All EVs' },
  { key: 'car', label: 'Cars' },
  { key: 'scooter', label: 'Scooters' },
  { key: 'bike', label: 'Bikes' },
  { key: 'e_rickshaw', label: 'E-Rickshaws' },
];

export function MarketplaceView({
  vehicles,
  advertisements,
  user,
  wishlistIds,
  selectedVehicle,
  onSelectVehicle,
  onToggleWishlist,
  onPurchaseComplete,
  onOpenAuth,
}: MarketplaceViewProps) {
  const [search, setSearch] = useState('');
  const [vehicleType, setVehicleType] = useState('all');
  const [city, setCity] = useState('all');
  const [portType, setPortType] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'range_desc'>('newest');
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  // Checkout state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'upi' | 'card' | 'net_banking' | 'cash'>('upi');
  const [paymentRemark, setPaymentRemark] = useState('');
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [payReceipt, setPayReceipt] = useState<{
    transactionId: string;
    amount: number;
    vehicleName: string;
  } | null>(null);

  const cities = useMemo(
    () => Array.from(new Set(vehicles.map((v) => v.city))).sort(),
    [vehicles],
  );

  const filtered = useMemo(
    () =>
      filterAndSortVehicles(vehicles, {
        search,
        vehicleType,
        city,
        portType,
        sortBy,
      }),
    [vehicles, search, vehicleType, city, portType, sortBy],
  );

  const compareVehicles = useMemo(
    () => vehicles.filter((v) => compareIds.includes(v.vehicleId)),
    [vehicles, compareIds],
  );

  const searchAds = advertisements.filter((a) => a.whereToPlace === 'while_searching');

  const toggleCompare = (vehicleId: number) => {
    setCompareIds((prev) => {
      if (prev.includes(vehicleId)) return prev.filter((id) => id !== vehicleId);
      if (prev.length >= 3) return [...prev.slice(1), vehicleId];
      return [...prev, vehicleId];
    });
  };

  const handleConfirmPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicle) return;
    setPayBusy(true);
    setPayError(null);
    try {
      const res = await apiRequest<{
        payment: { transactionId: string; amount: number };
      }>('/api/payments/vehicle', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({
          vehicleId: selectedVehicle.vehicleId,
          paymentMode,
          paymentRemark,
        }),
      });
      setPayReceipt({
        transactionId: res.payment.transactionId,
        amount: res.payment.amount,
        vehicleName: `${selectedVehicle.brand} ${selectedVehicle.model}`,
      });
      setCheckoutOpen(false);
      await onPurchaseComplete();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Payment failed. Please try again.');
    } finally {
      setPayBusy(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0B6E4F]">Used-EV Marketplace</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#0F172A] mt-1">
            Verified Pre-Owned Electric Vehicles
          </h1>
          <p className="text-sm text-[#475569] mt-1.5">
            Every listing is EV-only, seller-verified, and displays battery capacity, range, and RC
            records.
          </p>
        </div>

        {compareIds.length > 0 && (
          <div className="flex items-center gap-3 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg transition-colors min-h-[44px] whitespace-nowrap"
            >
              <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
              Compare ({compareIds.length})
            </button>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-medium text-[#475569] hover:text-[#0F172A] px-2 py-2"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-[#E2E8EE] rounded-xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="ev-search" className="sr-only">
              Search electric vehicles
            </label>
            <input
              id="ev-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by brand, model, city, or port (e.g. Nexon, Ather, CCS2)..."
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <select
              aria-label="Filter by city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="px-3 py-2.5 text-sm rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A]"
            >
              <option value="all">All Cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by charging port"
              value={portType}
              onChange={(e) => setPortType(e.target.value)}
              className="px-3 py-2.5 text-sm rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A]"
            >
              <option value="all">All Ports</option>
              <option value="ccs2">CCS2</option>
              <option value="type 2">Type 2</option>
              <option value="ather">Ather Grid / 5A</option>
              <option value="15a">15A Portable</option>
            </select>

            <select
              aria-label="Sort electric vehicles"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'newest' | 'price_asc' | 'price_desc' | 'range_desc')
              }
              className="col-span-2 sm:col-span-1 px-3 py-2.5 text-sm rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A]"
            >
              <option value="newest">Newest Year</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="range_desc">Highest Range</option>
            </select>
          </div>
        </div>

        {/* Interactive Vehicle Type Segmented Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div
            role="group"
            aria-label="Filter by vehicle category"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F1F4F6] rounded-lg"
          >
            {VEHICLE_TYPES.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setVehicleType(t.key)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap min-h-[36px] ${
                  vehicleType === t.key
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#64748B] font-mono tabular-nums">
            Showing {filtered.length} of {vehicles.length} verified EVs
          </p>
        </div>
      </div>

      {/* Sponsored Search Ad (if active in TBL_Advertisement) */}
      {searchAds.length > 0 && (
        <div className="bg-white border border-[#E2E8EE] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#64748B]">
              Sponsored CPO Partner · {searchAds[0].cpoName} · {searchAds[0].cpoCity}
            </p>
            <p className="text-sm font-semibold text-[#0F172A] mt-0.5">{searchAds[0].title}</p>
          </div>
          <span className="text-xs font-mono text-[#0B6E4F] shrink-0">Active Campaign</span>
        </div>
      )}

      {/* Payment Confirmation Banner */}
      {payReceipt && (
        <div
          role="status"
          className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#0B6E4F] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[#065F46]">
                Purchase Confirmed — {payReceipt.vehicleName}
              </p>
              <p className="text-xs text-[#047857] mt-0.5 font-mono tabular-nums">
                Transaction {payReceipt.transactionId} · Amount {formatINR(payReceipt.amount)} ·
                Recorded in Payments Ledger
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPayReceipt(null)}
            className="text-xs font-semibold text-[#065F46] hover:underline self-start sm:self-auto"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Vehicle Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E2E8EE] rounded-xl p-12 text-center space-y-3">
          <p className="text-base font-semibold text-[#0F172A]">No matching electric vehicles</p>
          <p className="text-sm text-[#475569]">
            Adjust your search query, vehicle type, or city filter to inspect more listings.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setVehicleType('all');
              setCity('all');
              setPortType('all');
            }}
            className="px-4 py-2 text-sm font-semibold text-[#0B6E4F] bg-[#F1F4F6] hover:bg-[#E2E8EE] rounded-lg"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((ev) => {
            const isWished = wishlistIds.has(ev.vehicleId);
            const isCompared = compareIds.includes(ev.vehicleId);
            return (
              <article
                key={ev.vehicleId}
                className="bg-white border border-[#E2E8EE] rounded-xl overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative aspect-[4/3] bg-[#F1F4F6] overflow-hidden">
                  <SmartImage
                    src={ev.images[0] ?? ''}
                    alt={`${ev.manufactureYear} ${ev.brand} ${ev.model}`}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    aria-label={
                      isWished
                        ? `Remove ${ev.brand} ${ev.model} from wishlist`
                        : `Save ${ev.brand} ${ev.model} to wishlist`
                    }
                    onClick={() => {
                      if (!user) {
                        onOpenAuth();
                        return;
                      }
                      onToggleWishlist(ev.vehicleId);
                    }}
                    className={`absolute top-3 right-3 w-10 h-10 rounded-lg bg-white/95 border border-[#E2E8EE] inline-flex items-center justify-center transition-colors ${
                      isWished ? 'text-[#DC2626]' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isWished ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs text-[#64748B]">
                      {formatVehicleTypeLabel(ev.vehicleType)} · {ev.city} · {ev.manufactureYear}
                    </p>
                    <h2 className="text-lg font-semibold text-[#0F172A]">
                      {ev.brand} {ev.model}
                    </h2>
                    <p className="text-xs font-mono tabular-nums text-[#475569]">
                      {ev.batteryCapacityKwh} kWh · {ev.rangeKm ?? '—'} km ·{' '}
                      {ev.batteryHealthPercent ?? '—'}% SoH · {ev.chargingPortType}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {ev.odometerReading.toLocaleString('en-IN')} km driven · Owner #{ev.numOfOwners}{' '}
                      · RC {ev.rcAvailable === 'yes' ? 'Verified' : 'Pending'}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E2E8EE] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono tabular-nums text-lg font-semibold text-[#0F172A]">
                        {formatINR(ev.price)}
                      </span>
                      <span className="text-xs text-[#64748B]">Seller: {ev.sellerName}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectVehicle(ev)}
                        className="flex-1 py-2 px-3 text-xs font-semibold text-white bg-[#0B6E4F] hover:bg-[#08543C] rounded-lg transition-colors min-h-[40px] whitespace-nowrap"
                      >
                        View Details
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCompare(ev.vehicleId)}
                        className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors min-h-[40px] whitespace-nowrap ${
                          isCompared
                            ? 'bg-[#0F172A] text-white border-[#0F172A]'
                            : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFB]'
                        }`}
                      >
                        {isCompared ? 'Comparing' : 'Compare'}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Vehicle Detail & Contiguous Purchase Module Modal */}
      {selectedVehicle && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vehicle-detail-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white border border-[#E2E8EE] rounded-xl w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8EE] sticky top-0 bg-white z-10">
              <div>
                <p className="text-xs text-[#64748B]">
                  {formatVehicleTypeLabel(selectedVehicle.vehicleType)} ·{' '}
                  {selectedVehicle.manufactureYear} · {selectedVehicle.city}
                </p>
                <h2 id="vehicle-detail-title" className="text-xl font-bold text-[#0F172A]">
                  {selectedVehicle.brand} {selectedVehicle.model}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close vehicle details"
                onClick={() => {
                  onSelectVehicle(null);
                  setCheckoutOpen(false);
                  setPayError(null);
                }}
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#475569] hover:bg-[#F1F4F6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left Gallery & Technical Spec Sheet */}
              <div className="lg:col-span-7 space-y-6">
                <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#F1F4F6] border border-[#E2E8EE]">
                  <SmartImage
                    src={selectedVehicle.images[0] ?? ''}
                    alt={`${selectedVehicle.brand} ${selectedVehicle.model}`}
                    className="w-full h-full object-cover"
                  />
                </div>

                {selectedVehicle.description && (
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A] mb-1.5">Seller Notes</h3>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      {selectedVehicle.description}
                    </p>
                  </div>
                )}

                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A] mb-3">
                    EV Technical Specifications
                  </h3>
                  <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-xs border-t border-[#E2E8EE] pt-4">
                    <div>
                      <dt className="text-[#64748B]">Battery Capacity</dt>
                      <dd className="font-mono tabular-nums font-semibold text-[#0F172A] mt-0.5">
                        {selectedVehicle.batteryCapacityKwh} kWh
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">Estimated Range</dt>
                      <dd className="font-mono tabular-nums font-semibold text-[#0F172A] mt-0.5">
                        {selectedVehicle.rangeKm ? `${selectedVehicle.rangeKm} km` : 'N/A'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">Battery Health</dt>
                      <dd className="font-mono tabular-nums font-semibold text-[#0B6E4F] mt-0.5">
                        {selectedVehicle.batteryHealthPercent
                          ? `${selectedVehicle.batteryHealthPercent}%`
                          : 'Verified'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">Charging Port</dt>
                      <dd className="font-mono font-semibold text-[#0F172A] mt-0.5">
                        {selectedVehicle.chargingPortType}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">Home Charge Time</dt>
                      <dd className="font-mono tabular-nums font-semibold text-[#0F172A] mt-0.5">
                        {selectedVehicle.homeChargingTime} hrs
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">Est. Full-Charge Cost</dt>
                      <dd className="font-mono tabular-nums font-semibold text-[#0F172A] mt-0.5">
                        {formatINR(estimateChargingCostINR(selectedVehicle.batteryCapacityKwh))}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">Odometer</dt>
                      <dd className="font-mono tabular-nums font-semibold text-[#0F172A] mt-0.5">
                        {selectedVehicle.odometerReading.toLocaleString('en-IN')} km
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">Ownership</dt>
                      <dd className="font-mono tabular-nums font-semibold text-[#0F172A] mt-0.5">
                        Owner #{selectedVehicle.numOfOwners}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">RC Book</dt>
                      <dd className="font-semibold text-[#0F172A] mt-0.5">
                        {selectedVehicle.rcAvailable === 'yes' ? 'Available' : 'Not Available'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">Top Speed</dt>
                      <dd className="font-mono tabular-nums font-semibold text-[#0F172A] mt-0.5">
                        {selectedVehicle.topSpeed ? `${selectedVehicle.topSpeed} km/h` : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">Curb Weight</dt>
                      <dd className="font-mono tabular-nums font-semibold text-[#0F172A] mt-0.5">
                        {selectedVehicle.weight ? `${selectedVehicle.weight} kg` : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">Colour</dt>
                      <dd className="font-semibold text-[#0F172A] mt-0.5">
                        {selectedVehicle.color || 'Standard'}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              {/* Right Contiguous Purchase Module */}
              <div className="lg:col-span-5 space-y-5">
                <div className="bg-[#F8FAFB] border border-[#E2E8EE] rounded-xl p-5 space-y-4">
                  <div>
                    <p className="text-xs text-[#64748B]">Asking Price (Negotiable with Seller)</p>
                    <p className="font-mono tabular-nums text-3xl font-bold text-[#0F172A] mt-1">
                      {formatINR(selectedVehicle.price)}
                    </p>
                    <p className="text-xs text-[#0B6E4F] font-medium mt-1">
                      Admin Verified · Available in {selectedVehicle.city}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E2E8EE] space-y-1 text-xs">
                    <p className="font-semibold text-[#0F172A]">
                      Seller: {selectedVehicle.sellerName}
                    </p>
                    <p className="text-[#475569]">Location: {selectedVehicle.sellerCity}</p>
                    {selectedVehicle.sellerPhone ? (
                      <p className="font-mono text-[#0F172A]">
                        Contact: {selectedVehicle.sellerPhone} · {selectedVehicle.sellerEmail}
                      </p>
                    ) : (
                      <p className="text-[#64748B]">
                        Sign in as a Member to reveal direct seller phone and email.
                      </p>
                    )}
                  </div>

                  {!checkoutOpen ? (
                    <div className="space-y-2.5 pt-2">
                      {user?.role === 'member' || user?.role === 'admin' ? (
                        selectedVehicle.memberId === user.id ? (
                          <p className="text-xs text-[#64748B] bg-white border border-[#E2E8EE] rounded-lg p-3">
                            This is your own EV listing. Edit price or manage status from your
                            Member Portal.
                          </p>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setCheckoutOpen(true)}
                            className="w-full py-3 px-4 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-sm font-semibold transition-colors min-h-[44px]"
                          >
                            Buy Vehicle Now
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectVehicle(null);
                            onOpenAuth();
                          }}
                          className="w-full py-3 px-4 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-sm font-semibold transition-colors min-h-[44px]"
                        >
                          Sign In as Member to Buy
                        </button>
                      )}

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (!user) {
                              onSelectVehicle(null);
                              onOpenAuth();
                              return;
                            }
                            onToggleWishlist(selectedVehicle.vehicleId);
                          }}
                          className="flex-1 py-2.5 px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFB] text-xs font-semibold text-[#0F172A] min-h-[40px]"
                        >
                          {wishlistIds.has(selectedVehicle.vehicleId)
                            ? 'Saved in Wishlist'
                            : 'Add to Wishlist'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCompare(selectedVehicle.vehicleId)}
                          className="flex-1 py-2.5 px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFB] text-xs font-semibold text-[#0F172A] min-h-[40px]"
                        >
                          {compareIds.includes(selectedVehicle.vehicleId)
                            ? 'In Comparison'
                            : 'Add to Compare'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleConfirmPurchase} className="space-y-3 pt-2 border-t border-[#E2E8EE]">
                      <p className="text-sm font-semibold text-[#0F172A]">Complete EV Payment</p>
                      {payError && (
                        <p role="alert" className="text-xs text-[#991B1B] bg-[#FEF2F2] p-2.5 rounded-lg">
                          {payError}
                        </p>
                      )}
                      <div>
                        <label htmlFor="veh-pay-mode" className="block text-xs font-medium text-[#334155] mb-1">
                          Payment Mode
                        </label>
                        <select
                          id="veh-pay-mode"
                          value={paymentMode}
                          onChange={(e) =>
                            setPaymentMode(
                              e.target.value as 'upi' | 'card' | 'net_banking' | 'cash',
                            )
                          }
                          className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                        >
                          <option value="upi">UPI Instant Transfer</option>
                          <option value="card">Debit / Credit Card</option>
                          <option value="net_banking">Net Banking (RTGS / NEFT)</option>
                          <option value="cash">Cash at Handover</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="veh-pay-remark" className="block text-xs font-medium text-[#334155] mb-1">
                          Payment Remark (Optional)
                        </label>
                        <input
                          id="veh-pay-remark"
                          type="text"
                          maxLength={100}
                          value={paymentRemark}
                          onChange={(e) => setPaymentRemark(e.target.value)}
                          placeholder="e.g. Verified RC handover at Vastral"
                          className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setCheckoutOpen(false)}
                          className="px-4 py-2.5 text-xs font-semibold border border-[#CBD5E1] bg-white rounded-lg"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={payBusy}
                          className="flex-1 py-2.5 px-4 text-xs font-semibold text-white bg-[#0B6E4F] hover:bg-[#08543C] rounded-lg min-h-[42px]"
                        >
                          {payBusy
                            ? 'Processing...'
                            : `Confirm ${formatINR(selectedVehicle.price)}`}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side EV Comparison Modal */}
      {compareOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="compare-modal-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white border border-[#E2E8EE] rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8EE]">
              <h2 id="compare-modal-title" className="text-lg font-bold text-[#0F172A]">
                Side-by-Side EV Comparison
              </h2>
              <button
                type="button"
                aria-label="Close comparison dialog"
                onClick={() => setCompareOpen(false)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-[#F1F4F6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8EE]">
                    <th className="py-3 pr-4 text-xs font-semibold text-[#64748B]">Specification</th>
                    {compareVehicles.map((ev) => (
                      <th key={ev.vehicleId} className="py-3 px-4 font-semibold text-[#0F172A]">
                        {ev.brand} {ev.model}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8EE] text-xs">
                  <tr>
                    <td className="py-3 pr-4 text-[#64748B]">Price</td>
                    {compareVehicles.map((ev) => (
                      <td key={ev.vehicleId} className="py-3 px-4 font-mono tabular-nums font-semibold">
                        {formatINR(ev.price)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-[#64748B]">Battery Capacity</td>
                    {compareVehicles.map((ev) => (
                      <td key={ev.vehicleId} className="py-3 px-4 font-mono tabular-nums">
                        {ev.batteryCapacityKwh} kWh
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-[#64748B]">Estimated Range</td>
                    {compareVehicles.map((ev) => (
                      <td key={ev.vehicleId} className="py-3 px-4 font-mono tabular-nums">
                        {ev.rangeKm ? `${ev.rangeKm} km` : '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-[#64748B]">Battery Health</td>
                    {compareVehicles.map((ev) => (
                      <td key={ev.vehicleId} className="py-3 px-4 font-mono tabular-nums text-[#0B6E4F] font-semibold">
                        {ev.batteryHealthPercent ? `${ev.batteryHealthPercent}%` : '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-[#64748B]">Charging Port</td>
                    {compareVehicles.map((ev) => (
                      <td key={ev.vehicleId} className="py-3 px-4 font-mono">
                        {ev.chargingPortType}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-[#64748B]">Home Charge Time</td>
                    {compareVehicles.map((ev) => (
                      <td key={ev.vehicleId} className="py-3 px-4 font-mono tabular-nums">
                        {ev.homeChargingTime} hrs
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-[#64748B]">Odometer</td>
                    {compareVehicles.map((ev) => (
                      <td key={ev.vehicleId} className="py-3 px-4 font-mono tabular-nums">
                        {ev.odometerReading.toLocaleString('en-IN')} km
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-[#64748B]">City &amp; Year</td>
                    {compareVehicles.map((ev) => (
                      <td key={ev.vehicleId} className="py-3 px-4">
                        {ev.city} · {ev.manufactureYear}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
