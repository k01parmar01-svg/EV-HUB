// src/components/ChargingPointsView.tsx
// Interactive Charging Point Map & Verified Station Directory (DFD 4.3.4)
import { useMemo, useState } from 'react';
import { ExternalLink, MapPin, Navigation, Search, Zap } from 'lucide-react';
import type { Advertisement, ChargingPoint } from '../types/evhub.ts';
import { calculateDistanceKm } from '../utils/evLogic.ts';
import { SmartImage } from './SmartImage.tsx';

interface ChargingPointsViewProps {
  chargingPoints: ChargingPoint[];
  advertisements: Advertisement[];
}

const REFERENCE_HUBS = [
  { name: 'Navrangpura (St. Xavier’s)', lat: 23.0365, lng: 72.5611 },
  { name: 'Vastral (GarageWale HQ)', lat: 22.9985, lng: 72.6601 },
  { name: 'SG Highway (Bodakdev)', lat: 23.0417, lng: 72.5074 },
  { name: 'GIFT City (Gandhinagar)', lat: 23.1628, lng: 72.6836 },
  { name: 'Vesu (Surat)', lat: 21.1458, lng: 72.7751 },
];

export function ChargingPointsView({
  chargingPoints,
  advertisements,
}: ChargingPointsViewProps) {
  const [search, setSearch] = useState('');
  const [connector, setConnector] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [originIndex, setOriginIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(chargingPoints[0]?.cpId ?? null);

  const origin = REFERENCE_HUBS[originIndex] ?? REFERENCE_HUBS[0];

  const cities = useMemo(
    () => Array.from(new Set(chargingPoints.map((cp) => cp.city))).sort(),
    [chargingPoints],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return chargingPoints
      .filter((cp) => {
        if (cityFilter !== 'all' && cp.city.toLowerCase() !== cityFilter.toLowerCase()) {
          return false;
        }
        if (
          connector !== 'all' &&
          !cp.connectorType.toLowerCase().includes(connector.toLowerCase())
        ) {
          return false;
        }
        if (q) {
          const hay = `${cp.stationName} ${cp.address} ${cp.city} ${cp.chargerBrand} ${cp.connectorType}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((cp) => ({
        ...cp,
        distanceKm: calculateDistanceKm(origin.lat, origin.lng, cp.latitude, cp.longitude),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [chargingPoints, search, connector, cityFilter, origin]);

  const activeStation =
    filtered.find((cp) => cp.cpId === selectedId) ?? filtered[0] ?? null;

  const stationAds = advertisements.filter((a) => a.whereToPlace === 'station_page');

  // Compute normalized map coordinates for the interactive coordinate canvas
  const mapBounds = useMemo(() => {
    const points = filtered.length > 0 ? filtered : chargingPoints;
    if (points.length === 0) {
      return { minLat: 22.9, maxLat: 23.2, minLng: 72.4, maxLng: 72.8 };
    }
    const lats = points.map((p) => p.latitude);
    const lngs = points.map((p) => p.longitude);
    const minLat = Math.min(...lats) - 0.08;
    const maxLat = Math.max(...lats) + 0.08;
    const minLng = Math.min(...lngs) - 0.08;
    const maxLng = Math.max(...lngs) + 0.08;
    return { minLat, maxLat, minLng, maxLng };
  }, [filtered, chargingPoints]);

  const projectPoint = (lat: number, lng: number) => {
    const xPct =
      ((lng - mapBounds.minLng) / Math.max(0.01, mapBounds.maxLng - mapBounds.minLng)) * 78 + 11;
    const yPct =
      (1 - (lat - mapBounds.minLat) / Math.max(0.01, mapBounds.maxLat - mapBounds.minLat)) * 74 +
      13;
    return {
      left: `${Math.min(90, Math.max(10, xPct))}%`,
      top: `${Math.min(86, Math.max(14, yPct))}%`,
    };
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0B6E4F]">Verified Charging Infrastructure</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#0F172A] mt-1">
            EV Charging Point Locator
          </h1>
          <p className="text-sm text-[#475569] mt-1.5">
            Every listed charging point has been verified by EV Hub Admin using real electricity
            utility records.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="origin-hub" className="text-[#475569] font-medium whitespace-nowrap">
            Distance from:
          </label>
          <select
            id="origin-hub"
            value={originIndex}
            onChange={(e) => setOriginIndex(Number(e.target.value))}
            className="px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] font-medium"
          >
            {REFERENCE_HUBS.map((hub, idx) => (
              <option key={hub.name} value={idx}>
                {hub.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E2E8EE] rounded-xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="cp-search" className="sr-only">
            Search charging points
          </label>
          <input
            id="cp-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search station name, address, charger brand..."
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-[#CBD5E1] bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter by connector type"
            className="inline-flex items-center gap-1 p-1 bg-[#F1F4F6] rounded-lg"
          >
            {['all', 'CCS2', 'Type 2', 'CHAdeMO'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setConnector(c)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap min-h-[36px] ${
                  connector === c
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {c === 'all' ? 'All Connectors' : c}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter charging points by city"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-[#CBD5E1] bg-white min-h-[42px]"
          >
            <option value="all">All Cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Interactive Coordinate Map + Selected Station Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E2E8EE] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#E2E8EE] flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0F172A]">
              Interactive Coordinate Map ({filtered.length} verified pins)
            </span>
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              Ref: {origin.lat.toFixed(4)}°N, {origin.lng.toFixed(4)}°E
            </span>
          </div>

          {/* Interactive SVG + Marker Map Canvas */}
          <div
            data-testid="charging-map-canvas"
            className="relative flex-1 min-h-[340px] bg-[#EEF3F5] overflow-hidden"
          >
            {/* Architectural grid & river contour */}
            <svg
              aria-hidden="true"
              className="absolute inset-0 w-full h-full text-[#CBD5E1]"
              preserveAspectRatio="none"
              viewBox="0 0 800 480"
            >
              <defs>
                <pattern id="evgrid" width="48" height="48" patternUnits="userSpaceOnUse">
                  <path
                    d="M 48 0 L 0 0 0 48"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.7"
                    strokeOpacity="0.45"
                  />
                </pattern>
              </defs>
              <rect width="800" height="480" fill="url(#evgrid)" />
              <path
                d="M 0 120 Q 240 165, 420 260 T 800 370"
                fill="none"
                stroke="#94A3B8"
                strokeWidth="2.5"
                strokeDasharray="6 6"
                strokeOpacity="0.45"
              />
              <path
                d="M 380 0 C 370 150, 410 300, 355 480"
                fill="none"
                stroke="#7DD3FC"
                strokeWidth="12"
                strokeOpacity="0.45"
              />
            </svg>

            {filtered.map((cp) => {
              const pos = projectPoint(cp.latitude, cp.longitude);
              const isSelected = activeStation?.cpId === cp.cpId;
              return (
                <button
                  key={cp.cpId}
                  type="button"
                  onClick={() => setSelectedId(cp.cpId)}
                  style={{ left: pos.left, top: pos.top }}
                  aria-label={`Select ${cp.stationName}, ${cp.powerKwh} kW ${cp.connectorType}`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-transform cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#0B6E4F] text-white scale-105 z-20 ring-4 ring-[#0B6E4F]/20'
                      : 'bg-white text-[#0F172A] border border-[#CBD5E1] hover:border-[#0B6E4F] z-10'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="font-mono tabular-nums">{cp.powerKwh} kW</span>
                </button>
              );
            })}

            {filtered.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
                <p className="text-sm text-[#475569] bg-white/90 px-4 py-2 rounded-lg border border-[#E2E8EE]">
                  No verified stations match these filters.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Active Station Inspector */}
        <div className="lg:col-span-5 bg-white border border-[#E2E8EE] rounded-xl overflow-hidden flex flex-col">
          {activeStation ? (
            <>
              <div className="aspect-[16/9] bg-[#F1F4F6]">
                <SmartImage
                  src={activeStation.images[0] ?? ''}
                  alt={activeStation.stationName}
                  fallbackKind="charger"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <p className="text-xs text-[#0B6E4F] font-medium">
                    Utility-Bill Verified · {activeStation.city} ·{' '}
                    <span className="font-mono tabular-nums">{activeStation.distanceKm} km away</span>
                  </p>
                  <h2 className="text-xl font-bold text-[#0F172A]">
                    {activeStation.stationName}
                  </h2>
                  <p className="text-sm text-[#475569]">{activeStation.address}</p>

                  <dl className="grid grid-cols-2 gap-3 pt-3 border-t border-[#E2E8EE] text-xs">
                    <div>
                      <dt className="text-[#64748B]">Connector</dt>
                      <dd className="font-mono font-semibold text-[#0F172A] mt-0.5">
                        {activeStation.connectorType}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">Power Output</dt>
                      <dd className="font-mono tabular-nums font-semibold text-[#0F172A] mt-0.5">
                        {activeStation.powerKwh} kW
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">Charger Hardware</dt>
                      <dd className="font-semibold text-[#0F172A] mt-0.5">
                        {activeStation.chargerBrand}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B]">Operator (CPO)</dt>
                      <dd className="font-semibold text-[#0F172A] mt-0.5">
                        {activeStation.operatorName}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[#64748B]">GPS Coordinates</dt>
                      <dd className="font-mono tabular-nums text-[#334155] mt-0.5">
                        {activeStation.latitude.toFixed(6)}, {activeStation.longitude.toFixed(6)} ·
                        Pincode {activeStation.pincode}
                      </dd>
                    </div>
                  </dl>
                </div>

                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${activeStation.latitude},${activeStation.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-sm font-semibold transition-colors min-h-[44px]"
                >
                  <Navigation className="w-4 h-4" aria-hidden="true" />
                  Navigate via Map Coordinates
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </>
          ) : (
            <div className="p-10 text-center text-sm text-[#475569]">
              Select a charging station pin on the map to inspect hardware and navigation details.
            </div>
          )}
        </div>
      </div>

      {/* Station Directory List */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-[#0F172A]">All Verified Charging Stations</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((cp) => {
            const isSelected = activeStation?.cpId === cp.cpId;
            return (
              <button
                key={cp.cpId}
                type="button"
                onClick={() => setSelectedId(cp.cpId)}
                className={`text-left p-5 rounded-xl border transition-colors bg-white ${
                  isSelected
                    ? 'border-[#0B6E4F] ring-1 ring-[#0B6E4F]'
                    : 'border-[#E2E8EE] hover:border-[#94A3B8]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs text-[#64748B]">
                    {cp.city} · {cp.connectorType}
                  </p>
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#0B6E4F]">
                    {cp.powerKwh} kW
                  </span>
                </div>
                <h3 className="text-base font-semibold text-[#0F172A] mt-1">{cp.stationName}</h3>
                <p className="text-xs text-[#475569] mt-1 line-clamp-2">{cp.address}</p>
                <div className="mt-3 pt-3 border-t border-[#E2E8EE] flex items-center justify-between text-xs text-[#64748B]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                    <span className="font-mono tabular-nums">{cp.distanceKm} km</span>
                  </span>
                  <span>{cp.chargerBrand}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Station Page CPO Advertisements */}
      {stationAds.length > 0 && (
        <div className="bg-white border border-[#E2E8EE] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#64748B]">
              Promoted Charging Station · {stationAds[0].cpoName}
            </p>
            <p className="text-base font-semibold text-[#0F172A] mt-0.5">{stationAds[0].title}</p>
          </div>
          <span className="text-xs font-mono text-[#0B6E4F] whitespace-nowrap">
            Active {stationAds[0].startDate ?? ''} – {stationAds[0].endDate ?? ''}
          </span>
        </div>
      )}
    </div>
  );
}
