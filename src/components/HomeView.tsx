// src/components/HomeView.tsx
import { ArrowRight, MapPin, ShieldCheck, SlidersHorizontal, Zap } from 'lucide-react';
import type { ActiveRoute, Advertisement, ChargingPoint, PlatformStats, VehicleListing } from '../types/evhub.ts';
import { formatINR, formatVehicleTypeLabel } from '../utils/evLogic.ts';
import { SmartImage } from './SmartImage.tsx';

interface HomeViewProps {
  stats: PlatformStats;
  vehicles: VehicleListing[];
  chargingPoints: ChargingPoint[];
  advertisements: Advertisement[];
  onNavigate: (route: ActiveRoute) => void;
  onSelectVehicle: (vehicle: VehicleListing) => void;
  onOpenAuth: () => void;
  isSignedIn: boolean;
}

const HERO_IMAGE = '/src/assets/images/hero_ev_showroom_1796935888396.jpg';
const CHARGER_IMAGE = '/src/assets/images/charging_station_hub_1796935892388.jpg';

export function HomeView({
  stats,
  vehicles,
  chargingPoints,
  advertisements,
  onNavigate,
  onSelectVehicle,
  onOpenAuth,
  isSignedIn,
}: HomeViewProps) {
  const featuredVehicles = vehicles.slice(0, 3);
  const homeAds = advertisements.filter((a) => a.whereToPlace === 'home_page');

  return (
    <div className="space-y-16 pb-16">
      {/* Section 1: Storefront Split Hero + Full-Width Live KPI Strip */}
      <section className="bg-white border-b border-[#E2E8EE]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <p className="text-sm font-medium text-[#0B6E4F]">
                  Dedicated Used-EV Marketplace &amp; Charging Network
                </p>
                <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#0F172A] leading-[1.08]">
                  Buy, sell, and charge electric vehicles in one place.
                </h1>
                <p className="text-base sm:text-lg text-[#475569] leading-relaxed max-w-xl">
                  “Every EV on the road today needed somewhere to start, someone to trust, and
                  somewhere to charge.”
                </p>
              </div>

              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('marketplace')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0B6E4F] hover:bg-[#08543C] rounded-lg transition-colors min-h-[44px] whitespace-nowrap"
                  >
                    Explore Used EVs
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('chargers')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-[#0F172A] bg-[#F1F4F6] hover:bg-[#E2E8EE] rounded-lg transition-colors min-h-[44px] whitespace-nowrap"
                  >
                    Locate Charging Points
                  </button>
                </div>

                <p className="text-xs text-[#64748B] pt-2 leading-relaxed">
                  Admin-verified EVs · Utility-bill verified CPO chargers · GarageWale Autotech
                </p>
              </div>
            </div>

            <div className="lg:col-span-6 min-w-0">
              <div className="relative w-full rounded-xl overflow-hidden border border-[#E2E8EE] aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[260px]">
                <SmartImage
                  src={HERO_IMAGE}
                  alt="Electric SUV parked under a modern architectural charging plaza"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-5 text-white">
                  <p className="text-xs font-medium text-white/85">
                    Ahmedabad · Gandhinagar · Surat · Vadodara
                  </p>
                  <p className="text-sm sm:text-base font-semibold mt-0.5">
                    Verified pre-owned EVs paired with mapped DC &amp; AC charging hubs
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Live KPI Strip Below Hero Split */}
          <div className="mt-10 pt-8 border-t border-[#E2E8EE] grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0F172A]">
                {stats.approvedVehicles}
              </p>
              <p className="text-sm text-[#475569] mt-1">Verified Used EVs</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0F172A]">
                {stats.verifiedStations}
              </p>
              <p className="text-sm text-[#475569] mt-1">Verified Charging Points</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0F172A]">
                {stats.activeOperators}
              </p>
              <p className="text-sm text-[#475569] mt-1">Active Charging Operators</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0F172A]">
                {stats.avgRating.toFixed(1)} / 5
              </p>
              <p className="text-sm text-[#475569] mt-1">
                Community Rating ({stats.feedbackCount} reviews)
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Used Electric Vehicles (3-Column Uniform Retail Grid) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#64748B]">Dedicated Used-EV Inventory</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1">
              Featured Verified Electric Vehicles
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B6E4F] hover:text-[#08543C] whitespace-nowrap self-start sm:self-auto"
          >
            View all EV listings
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {featuredVehicles.length === 0 ? (
          <div className="bg-white border border-[#E2E8EE] rounded-xl p-10 text-center">
            <p className="text-sm text-[#475569]">
              Loading verified electric vehicles from the EV Hub catalog...
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredVehicles.map((ev) => (
              <article
                key={ev.vehicleId}
                className="group bg-white border border-[#E2E8EE] rounded-xl overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="aspect-[4/3] bg-[#F1F4F6] overflow-hidden">
                  <SmartImage
                    src={ev.images[0] ?? ''}
                    alt={`${ev.manufactureYear} ${ev.brand} ${ev.model}`}
                    className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs text-[#64748B]">
                      {formatVehicleTypeLabel(ev.vehicleType)} · {ev.city} · {ev.manufactureYear}
                    </p>
                    <h3 className="text-lg font-semibold text-[#0F172A]">
                      {ev.brand} {ev.model}
                    </h3>
                    <p className="text-xs text-[#475569] font-mono tabular-nums">
                      {ev.rangeKm ? `${ev.rangeKm} km range` : `${ev.batteryCapacityKwh} kWh`} ·{' '}
                      {ev.batteryHealthPercent ? `${ev.batteryHealthPercent}% battery` : ev.chargingPortType} ·{' '}
                      {ev.odometerReading.toLocaleString('en-IN')} km
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E2E8EE] flex items-center justify-between gap-3">
                    <span className="font-mono tabular-nums text-lg font-semibold text-[#0F172A]">
                      {formatINR(ev.price)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectVehicle(ev)}
                      className="px-3.5 py-2 text-xs font-semibold text-[#0B6E4F] bg-[#F1F4F6] hover:bg-[#0B6E4F] hover:text-white rounded-lg transition-colors whitespace-nowrap min-h-[40px]"
                    >
                      Inspect EV
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Charging Network Discovery & Active CPO Spotlight */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-[#E2E8EE] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 min-w-0 w-full aspect-[16/10] lg:aspect-auto">
            <SmartImage
              src={homeAds[0]?.advtUpload ?? CHARGER_IMAGE}
              alt="Verified DC fast charging station bay under solar canopy"
              fallbackKind="charger"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#0B6E4F]">
                Centralized Charging-Point Discovery
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">
                Every station verified against an active electricity bill.
              </h2>
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                Charging Point Operators register their real utility consumer number and charger
                serial ID before going live. Filter {chargingPoints.length} verified stations by
                CCS2, Type 2, or CHAdeMO connector and navigate directly from the map.
              </p>
            </div>

            {homeAds.length > 0 && (
              <div className="bg-[#F8FAFB] border border-[#E2E8EE] rounded-lg p-4">
                <p className="text-xs text-[#64748B]">
                  Featured CPO Promotion · {homeAds[0].cpoName} · {homeAds[0].cpoCity}
                </p>
                <p className="text-sm font-semibold text-[#0F172A] mt-1">{homeAds[0].title}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('chargers')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B6E4F] hover:bg-[#08543C] rounded-lg transition-colors min-h-[44px]"
              >
                <MapPin className="w-4 h-4" aria-hidden="true" />
                Open Station Map
              </button>
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0F172A] border border-[#CBD5E1] hover:bg-[#F8FAFB] rounded-lg transition-colors min-h-[44px]"
                >
                  Register as Member or CPO
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Why EV Hub + GarageWale Autotech Service Guidance */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 pt-4 border-t border-[#E2E8EE]">
          <div className="space-y-2 pt-6">
            <ShieldCheck className="w-5 h-5 text-[#0B6E4F]" aria-hidden="true" />
            <h3 className="text-lg font-semibold text-[#0F172A]">
              01. Verified Sellers &amp; Battery Clarity
            </h3>
            <p className="text-sm text-[#475569] leading-relaxed">
              Every Member listing passes Admin verification and exposes battery capacity (kWh),
              reported health %, RC availability, and home charging time upfront.
            </p>
          </div>
          <div className="space-y-2 pt-6">
            <SlidersHorizontal className="w-5 h-5 text-[#0B6E4F]" aria-hidden="true" />
            <h3 className="text-lg font-semibold text-[#0F172A]">
              02. EV-Only Comparison &amp; Direct Settlement
            </h3>
            <p className="text-sm text-[#475569] leading-relaxed">
              Compare electric cars, scooters, bikes, and e-rickshaws side-by-side without petrol
              clutter, save favorites to your wishlist, and record transparent payments.
            </p>
          </div>
          <div className="space-y-2 pt-6">
            <Zap className="w-5 h-5 text-[#0B6E4F]" aria-hidden="true" />
            <h3 className="text-lg font-semibold text-[#0F172A]">
              03. Backed by GarageWale Autotech
            </h3>
            <p className="text-sm text-[#475569] leading-relaxed">
              Developed in Ahmedabad under the industry guidance of GarageWale Autotech Pvt. Ltd.
              to unify pre-owned EV discovery, charging infrastructure, and trusted servicing.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
