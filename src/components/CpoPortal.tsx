// src/components/CpoPortal.tsx
// Complete Charging Point Operator (CPO) Dashboard (Section 3.1.4 & DFD 4.3.4–4.3.9)
import { useCallback, useEffect, useState } from 'react';
import {
  CreditCard,
  LogOut,
  Megaphone,
  Plus,
  ShieldAlert,
  User,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type {
  Advertisement,
  AdvtPayment,
  AdvtPlan,
  AuthUser,
  ChargingPoint,
  ComplaintEntry,
} from '../types/evhub.ts';
import {
  calculateAdTotalPrice,
  formatINR,
  formatStatusLabel,
} from '../utils/evLogic.ts';

interface CpoPortalProps {
  user: AuthUser;
  onUserUpdated: (u: AuthUser) => void;
  onRefreshPublic: () => Promise<void>;
  onSignOut: () => void;
}

type CpoSection = 'stations' | 'ads' | 'payments' | 'complaints' | 'profile';

export function CpoPortal({
  user,
  onUserUpdated,
  onRefreshPublic,
  onSignOut,
}: CpoPortalProps) {
  const [section, setSection] = useState<CpoSection>('stations');
  const [stations, setStations] = useState<ChargingPoint[]>([]);
  const [plans, setPlans] = useState<AdvtPlan[]>([]);
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [adPayments, setAdPayments] = useState<AdvtPayment[]>([]);
  const [complaints, setComplaints] = useState<ComplaintEntry[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add Station form
  const [showAddCp, setShowAddCp] = useState(false);
  const [stName, setStName] = useState('');
  const [stLat, setStLat] = useState('23.022500');
  const [stLng, setStLng] = useState('72.571400');
  const [stAddr, setStAddr] = useState('');
  const [stCity, setStCity] = useState(user.city || 'Ahmedabad');
  const [stPin, setStPin] = useState(user.pincode || '380009');
  const [stConsumer, setStConsumer] = useState('');
  const [stBillOwner, setStBillOwner] = useState(user.fullName);
  const [stBillUrl, setStBillUrl] = useState('/docs/bills/torrent-power-2026.pdf');
  const [stBrand, setStBrand] = useState('Exicom Harmony');
  const [stSerial, setStSerial] = useState('');
  const [stConnector, setStConnector] = useState('CCS2');
  const [stPower, setStPower] = useState('60');

  // Create Ad form
  const [selectedPlanId, setSelectedPlanId] = useState<number>(0);
  const [adTitle, setAdTitle] = useState('');
  const [adDays, setAdDays] = useState('7');
  const [payMode, setPayMode] = useState<'upi' | 'card' | 'netbanking'>('upi');

  // Complaint form
  const [compSubject, setCompSubject] = useState('');
  const [compDesc, setCompDesc] = useState('');

  // Profile form
  const [ownerName, setOwnerName] = useState(user.fullName);
  const [phoneNo, setPhoneNo] = useState(user.phoneNo);
  const [address, setAddress] = useState(user.address);
  const [city, setCity] = useState(user.city);
  const [state, setState] = useState(user.state);
  const [pincode, setPincode] = useState(user.pincode);

  const loadData = useCallback(async () => {
    try {
      const [cpRes, planRes, adRes, payRes, compRes] = await Promise.all([
        apiRequest<{ chargingPoints: ChargingPoint[] }>('/api/charging-points?scope=mine', {
          requireToken: true,
        }),
        apiRequest<{ plans: AdvtPlan[] }>('/api/advt-plans'),
        apiRequest<{ advertisements: Advertisement[] }>('/api/advertisements?scope=mine', {
          requireToken: true,
        }),
        apiRequest<{ payments: AdvtPayment[] }>('/api/payments/advertisement', {
          requireToken: true,
        }),
        apiRequest<{ complaints: ComplaintEntry[] }>('/api/complaints', {
          requireToken: true,
        }),
      ]);
      setStations(cpRes.chargingPoints);
      setPlans(planRes.plans);
      if (planRes.plans[0] && selectedPlanId === 0) {
        setSelectedPlanId(planRes.plans[0].planId);
      }
      setAds(adRes.advertisements);
      setAdPayments(payRes.payments);
      setComplaints(compRes.complaints);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load CPO workspace.');
    }
  }, [selectedPlanId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddStation = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/charging-points', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({
          stationName: stName,
          latitude: Number(stLat),
          longitude: Number(stLng),
          address: stAddr,
          city: stCity,
          pincode: stPin,
          consumerNum: stConsumer,
          billOwnerName: stBillOwner,
          electricityBillUrl: stBillUrl,
          chargerBrand: stBrand,
          serialNum: stSerial,
          connectorType: stConnector,
          powerKwh: Number(stPower),
        }),
      });
      setShowAddCp(false);
      setStName('');
      setStAddr('');
      setStConsumer('');
      setStSerial('');
      setNotice('Charging point registered and queued for Admin electricity-bill verification.');
      await loadData();
      await onRefreshPublic();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register charging point.');
    }
  };

  const handleDeactivateStation = async (cpId: number) => {
    try {
      await apiRequest(`/api/charging-points/${cpId}`, {
        method: 'DELETE',
        requireToken: true,
      });
      setNotice('Charging station deactivated.');
      await loadData();
      await onRefreshPublic();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to deactivate station.');
    }
  };

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/advertisements', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({
          planId: selectedPlanId,
          title: adTitle,
          durationDays: Number(adDays),
          advtUpload: '/src/assets/images/charging_station_hub_1796935892388.jpg',
        }),
      });
      setAdTitle('');
      setNotice('Advertisement campaign created. Complete payment below to publish it live.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create advertisement.');
    }
  };

  const handlePayAd = async (advtId: number) => {
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/payments/advertisement', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({
          advtId,
          paymentMode: payMode,
          remarks: 'CPO portal payment',
        }),
      });
      setNotice('Payment succeeded — your charging station advertisement is now live.');
      await loadData();
      await onRefreshPublic();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ad payment failed.');
    }
  };

  const handleDeactivateAd = async (advtId: number) => {
    try {
      await apiRequest(`/api/advertisements/${advtId}/status`, {
        method: 'PATCH',
        requireToken: true,
        body: JSON.stringify({ status: 'deactivated' }),
      });
      setNotice('Advertisement deactivated.');
      await loadData();
      await onRefreshPublic();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to deactivate advertisement.');
    }
  };

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/complaints', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({ subject: compSubject, description: compDesc }),
      });
      setCompSubject('');
      setCompDesc('');
      setNotice('Complaint submitted to Admin.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit complaint.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ user: AuthUser }>('/api/auth/profile', {
        method: 'PUT',
        requireToken: true,
        body: JSON.stringify({
          ownerName,
          phoneNo,
          address,
          city,
          state,
          pincode,
        }),
      });
      onUserUpdated(res.user);
      setNotice('CPO profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save CPO profile.');
    }
  };

  const activePlan = plans.find((p) => p.planId === selectedPlanId);
  const calculatedTotal = activePlan
    ? calculateAdTotalPrice(activePlan.price, Number(adDays) || 1)
    : 0;

  const navItems: Array<{ key: CpoSection; label: string; icon: typeof Zap }> = [
    { key: 'stations', label: 'My Charging Points', icon: Zap },
    { key: 'ads', label: 'Ad Plans & Campaigns', icon: Megaphone },
    { key: 'payments', label: 'Ad Payments', icon: CreditCard },
    { key: 'complaints', label: 'Complaints', icon: ShieldAlert },
    { key: 'profile', label: 'Operator Profile', icon: User },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 bg-white border border-[#E2E8EE] rounded-xl p-4 space-y-4">
          <div className="pb-3 border-b border-[#E2E8EE]">
            <p className="text-xs text-[#0B6E4F] font-semibold">Charging Point Operator</p>
            <h1 className="text-lg font-bold text-[#0F172A] mt-0.5 truncate">{user.fullName}</h1>
            <p className="text-xs text-[#64748B] truncate">{user.email}</p>
          </div>

          <nav aria-label="CPO portal navigation" className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setSection(item.key);
                    setError(null);
                    setNotice(null);
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[42px] ${
                    active ? 'bg-[#0B6E4F] text-white' : 'text-[#334155] hover:bg-[#F1F4F6]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-[#E2E8EE]">
            <button
              type="button"
              onClick={onSignOut}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#334155] hover:bg-[#F8FAFB] min-h-[40px]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="lg:col-span-9 space-y-6">
          {notice && (
            <div role="status" className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46]">
              {notice}
            </div>
          )}
          {error && (
            <div role="alert" className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]">
              {error}
            </div>
          )}

          {/* STATIONS SECTION */}
          {section === 'stations' && (
            <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#0F172A]">My Charging Points</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Register stations with GPS coordinates and electricity consumer proof.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddCp((p) => !p)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-xs font-semibold min-h-[42px] whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  {showAddCp ? 'Close Form' : 'Add Charging Point'}
                </button>
              </div>

              {showAddCp && (
                <form
                  onSubmit={handleAddStation}
                  className="p-5 bg-[#F8FAFB] border border-[#E2E8EE] rounded-xl space-y-4"
                >
                  <h3 className="text-sm font-bold text-[#0F172A]">Register Charging Point</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="cp-name" className="block text-xs font-medium text-[#334155] mb-1">
                        Station Name
                      </label>
                      <input
                        id="cp-name"
                        type="text"
                        required
                        value={stName}
                        onChange={(e) => setStName(e.target.value)}
                        placeholder="Satellite GreenCharge Hub"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="cp-power" className="block text-xs font-medium text-[#334155] mb-1">
                        Power (kW)
                      </label>
                      <input
                        id="cp-power"
                        type="number"
                        step="0.5"
                        required
                        value={stPower}
                        onChange={(e) => setStPower(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label htmlFor="cp-lat" className="block text-xs font-medium text-[#334155] mb-1">
                        Latitude
                      </label>
                      <input
                        id="cp-lat"
                        type="number"
                        step="0.000001"
                        required
                        value={stLat}
                        onChange={(e) => setStLat(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label htmlFor="cp-lng" className="block text-xs font-medium text-[#334155] mb-1">
                        Longitude
                      </label>
                      <input
                        id="cp-lng"
                        type="number"
                        step="0.000001"
                        required
                        value={stLng}
                        onChange={(e) => setStLng(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label htmlFor="cp-city" className="block text-xs font-medium text-[#334155] mb-1">
                        City
                      </label>
                      <input
                        id="cp-city"
                        type="text"
                        required
                        value={stCity}
                        onChange={(e) => setStCity(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="cp-pin" className="block text-xs font-medium text-[#334155] mb-1">
                        Pincode
                      </label>
                      <input
                        id="cp-pin"
                        type="text"
                        required
                        maxLength={6}
                        value={stPin}
                        onChange={(e) => setStPin(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="cp-addr" className="block text-xs font-medium text-[#334155] mb-1">
                      Complete Address
                    </label>
                    <input
                      id="cp-addr"
                      type="text"
                      required
                      value={stAddr}
                      onChange={(e) => setStAddr(e.target.value)}
                      placeholder="132 Feet Ring Road, Satellite, Ahmedabad"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="cp-brand" className="block text-xs font-medium text-[#334155] mb-1">
                        Charger Brand
                      </label>
                      <input
                        id="cp-brand"
                        type="text"
                        required
                        value={stBrand}
                        onChange={(e) => setStBrand(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="cp-serial" className="block text-xs font-medium text-[#334155] mb-1">
                        Charger Serial Number
                      </label>
                      <input
                        id="cp-serial"
                        type="text"
                        required
                        value={stSerial}
                        onChange={(e) => setStSerial(e.target.value)}
                        placeholder="EXC-60KW-SAT08"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label htmlFor="cp-conn" className="block text-xs font-medium text-[#334155] mb-1">
                        Connector Type
                      </label>
                      <select
                        id="cp-conn"
                        value={stConnector}
                        onChange={(e) => setStConnector(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      >
                        <option value="CCS2">CCS2</option>
                        <option value="Type 2">Type 2</option>
                        <option value="CHAdeMO">CHAdeMO</option>
                        <option value="GB/T">GB/T</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="cp-cons" className="block text-xs font-medium text-[#334155] mb-1">
                        Electricity Consumer No.
                      </label>
                      <input
                        id="cp-cons"
                        type="text"
                        required
                        value={stConsumer}
                        onChange={(e) => setStConsumer(e.target.value)}
                        placeholder="TOR-AHM-9041221"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label htmlFor="cp-owner" className="block text-xs font-medium text-[#334155] mb-1">
                        Bill Owner Name
                      </label>
                      <input
                        id="cp-owner"
                        type="text"
                        required
                        value={stBillOwner}
                        onChange={(e) => setStBillOwner(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="cp-bill" className="block text-xs font-medium text-[#334155] mb-1">
                        Electricity Bill Ref
                      </label>
                      <input
                        id="cp-bill"
                        type="text"
                        required
                        value={stBillUrl}
                        onChange={(e) => setStBillUrl(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-xs font-semibold min-h-[42px]"
                  >
                    Submit Charging Point for Verification
                  </button>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8EE] text-[#64748B]">
                      <th className="py-3 pr-4 font-semibold">Station</th>
                      <th className="py-3 px-3 font-semibold">Hardware</th>
                      <th className="py-3 px-3 font-semibold">Utility Consumer No.</th>
                      <th className="py-3 px-3 font-semibold">Status</th>
                      <th className="py-3 pl-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8EE]">
                    {stations.map((cp) => (
                      <tr key={cp.cpId}>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#0F172A]">{cp.stationName}</p>
                          <p className="text-[#64748B]">
                            {cp.city} · {cp.latitude.toFixed(4)}, {cp.longitude.toFixed(4)}
                          </p>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-[#334155]">
                          {cp.connectorType} · {cp.powerKwh} kW · {cp.chargerBrand}
                        </td>
                        <td className="py-3 px-3 font-mono text-[#334155]">
                          {cp.consumerNum ?? '—'}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`font-semibold ${
                              cp.verifyStatus === 'verified'
                                ? 'text-[#0B6E4F]'
                                : cp.verifyStatus === 'rejected'
                                  ? 'text-[#DC2626]'
                                  : 'text-[#D97706]'
                            }`}
                          >
                            {formatStatusLabel(cp.verifyStatus)}
                          </span>
                          {cp.adminRemarks && (
                            <p className="text-[11px] text-[#64748B] mt-0.5">{cp.adminRemarks}</p>
                          )}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          {cp.verifyStatus !== 'deactivated' && (
                            <button
                              type="button"
                              onClick={() => handleDeactivateStation(cp.cpId)}
                              className="text-[#DC2626] font-semibold hover:underline"
                            >
                              Deactivate
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ADVERTISEMENT PLANS & CAMPAIGNS SECTION */}
          {section === 'ads' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-5">
                <div>
                  <h2 className="text-xl font-bold text-[#0F172A]">
                    Promote Your Charging Stations
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Select an active Admin Advertisement Plan, configure campaign duration, and pay
                    to activate immediately.
                  </p>
                </div>

                <form onSubmit={handleCreateAd} className="space-y-4 bg-[#F8FAFB] border border-[#E2E8EE] rounded-xl p-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {plans.map((p) => (
                      <button
                        key={p.planId}
                        type="button"
                        onClick={() => setSelectedPlanId(p.planId)}
                        className={`text-left p-4 rounded-lg border transition-colors bg-white ${
                          selectedPlanId === p.planId
                            ? 'border-[#0B6E4F] ring-1 ring-[#0B6E4F]'
                            : 'border-[#E2E8EE] hover:border-[#94A3B8]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-[#0F172A]">{p.planName}</p>
                          <span className="font-mono tabular-nums text-xs font-bold text-[#0B6E4F]">
                            {formatINR(p.price)}/day
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] mt-1">
                          Placement: {formatStatusLabel(p.location)} · Format:{' '}
                          {p.advtFormat.toUpperCase()}
                        </p>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="ad-title" className="block text-xs font-medium text-[#334155] mb-1">
                        Campaign Headline (max 50 chars)
                      </label>
                      <input
                        id="ad-title"
                        type="text"
                        required
                        maxLength={50}
                        value={adTitle}
                        onChange={(e) => setAdTitle(e.target.value)}
                        placeholder="Fast 60kW Charging — 15% Weekend Discount"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="ad-days" className="block text-xs font-medium text-[#334155] mb-1">
                        Duration (Days)
                      </label>
                      <input
                        id="ad-days"
                        type="number"
                        min={1}
                        max={90}
                        required
                        value={adDays}
                        onChange={(e) => setAdDays(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                    <p className="text-xs text-[#475569]">
                      Estimated Total:{' '}
                      <span className="font-mono tabular-nums text-base font-bold text-[#0F172A]">
                        {formatINR(calculatedTotal)}
                      </span>
                    </p>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-xs font-semibold min-h-[42px]"
                    >
                      Create Campaign
                    </button>
                  </div>
                </form>

                {/* CPO Campaigns List */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm font-bold text-[#0F172A]">My Advertisement Campaigns</h3>
                    <div className="flex items-center gap-2 text-xs">
                      <label htmlFor="cpo-pay-mode" className="text-[#64748B]">
                        Payment Mode:
                      </label>
                      <select
                        id="cpo-pay-mode"
                        value={payMode}
                        onChange={(e) =>
                          setPayMode(e.target.value as 'upi' | 'card' | 'netbanking')
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                      >
                        <option value="upi">UPI</option>
                        <option value="card">Card</option>
                        <option value="netbanking">Net Banking</option>
                      </select>
                    </div>
                  </div>

                  <div className="divide-y divide-[#E2E8EE]">
                    {ads.map((ad) => (
                      <div
                        key={ad.advtId}
                        className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#0F172A]">{ad.title}</p>
                          <p className="text-xs text-[#64748B] font-mono tabular-nums mt-0.5">
                            {ad.planName} · {ad.durationDays} days · {formatINR(ad.price)} ·{' '}
                            <span className="font-sans font-semibold text-[#0B6E4F]">
                              {formatStatusLabel(ad.status)}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {ad.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => handlePayAd(ad.advtId)}
                              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0B6E4F] hover:bg-[#08543C] rounded-lg min-h-[38px]"
                            >
                              Pay {formatINR(ad.price)} &amp; Activate
                            </button>
                          )}
                          {ad.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => handleDeactivateAd(ad.advtId)}
                              className="px-3 py-2 text-xs font-semibold text-[#DC2626] border border-[#FECACA] rounded-lg"
                            >
                              Stop Ad
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* AD PAYMENTS SECTION */}
          {section === 'payments' && (
            <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-5">
              <h2 className="text-xl font-bold text-[#0F172A]">Advertisement Payment Ledger</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8EE] text-[#64748B]">
                      <th className="py-3 pr-4 font-semibold">Transaction ID</th>
                      <th className="py-3 px-3 font-semibold">Campaign</th>
                      <th className="py-3 px-3 font-semibold">Mode</th>
                      <th className="py-3 px-3 font-semibold text-right">Amount</th>
                      <th className="py-3 pl-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8EE]">
                    {adPayments.map((p) => (
                      <tr key={p.advtPayId}>
                        <td className="py-3 pr-4 font-mono">{p.transactionId}</td>
                        <td className="py-3 px-3 font-semibold text-[#0F172A]">{p.advtTitle}</td>
                        <td className="py-3 px-3 uppercase font-mono">{p.paymentMode}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                          {formatINR(p.amount)}
                        </td>
                        <td className="py-3 pl-3 font-semibold text-[#0B6E4F]">
                          {formatStatusLabel(p.payStatus)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* COMPLAINTS SECTION */}
          {section === 'complaints' && (
            <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-6">
              <h2 className="text-xl font-bold text-[#0F172A]">Operator Support &amp; Complaints</h2>
              <form onSubmit={handleSubmitComplaint} className="space-y-3 bg-[#F8FAFB] border border-[#E2E8EE] rounded-xl p-4">
                <div>
                  <label htmlFor="cpo-comp-sub" className="block text-xs font-medium text-[#334155] mb-1">
                    Subject
                  </label>
                  <input
                    id="cpo-comp-sub"
                    type="text"
                    required
                    value={compSubject}
                    onChange={(e) => setCompSubject(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="cpo-comp-desc" className="block text-xs font-medium text-[#334155] mb-1">
                    Description
                  </label>
                  <textarea
                    id="cpo-comp-desc"
                    required
                    rows={3}
                    value={compDesc}
                    onChange={(e) => setCompDesc(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-lg bg-[#0B6E4F] text-white text-xs font-semibold min-h-[42px]"
                >
                  Submit Complaint
                </button>
              </form>
              <div className="divide-y divide-[#E2E8EE]">
                {complaints.map((c) => (
                  <div key={c.complaintId} className="py-4 space-y-1.5">
                    <p className="text-sm font-semibold text-[#0F172A]">{c.subject}</p>
                    <p className="text-xs text-[#64748B]">
                      Status: <span className="font-semibold text-[#0B6E4F]">{formatStatusLabel(c.status)}</span>
                    </p>
                    <p className="text-xs text-[#334155]">{c.description}</p>
                    {c.adminResponse && (
                      <p className="text-xs bg-[#F8FAFB] border border-[#E2E8EE] rounded-lg p-3 text-[#0F172A]">
                        Admin Response: {c.adminResponse}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PROFILE SECTION */}
          {section === 'profile' && (
            <form onSubmit={handleSaveProfile} className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-4">
              <div>
                <h2 className="text-xl font-bold text-[#0F172A]">CPO Profile &amp; ID Proof</h2>
                <p className="text-xs text-[#64748B] font-mono mt-1">
                  Submitted ID: {(user.idProofType ?? 'PAN').toUpperCase()} · {user.idProofNum ?? 'Verified'}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cpo-name" className="block text-xs font-medium text-[#334155] mb-1">
                    Owner / Operator Name
                  </label>
                  <input
                    id="cpo-name"
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                  />
                </div>
                <div>
                  <label htmlFor="cpo-phone" className="block text-xs font-medium text-[#334155] mb-1">
                    Phone Number
                  </label>
                  <input
                    id="cpo-phone"
                    type="tel"
                    required
                    value={phoneNo}
                    onChange={(e) => setPhoneNo(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="cpo-addr" className="block text-xs font-medium text-[#334155] mb-1">
                    Business Address
                  </label>
                  <input
                    id="cpo-addr"
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                  />
                </div>
                <div>
                  <label htmlFor="cpo-city" className="block text-xs font-medium text-[#334155] mb-1">
                    City
                  </label>
                  <input
                    id="cpo-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cpo-state" className="block text-xs font-medium text-[#334155] mb-1">
                      State
                    </label>
                    <input
                      id="cpo-state"
                      type="text"
                      required
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                  <div>
                    <label htmlFor="cpo-pin" className="block text-xs font-medium text-[#334155] mb-1">
                      Pincode
                    </label>
                    <input
                      id="cpo-pin"
                      type="text"
                      required
                      maxLength={6}
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] font-mono"
                    />
                  </div>
                </div>
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-xs font-semibold min-h-[42px]"
              >
                Save Operator Profile
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
