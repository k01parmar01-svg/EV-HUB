// src/components/MemberPortal.tsx
// Complete Member Dashboard (Section 3.1.3 & DFD 4.3.2–4.3.9)
import { useCallback, useEffect, useState } from 'react';
import {
  Car,
  CreditCard,
  Heart,
  LogOut,
  MessageSquare,
  Plus,
  ShieldAlert,
  Trash2,
  User,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type {
  AuthUser,
  ComplaintEntry,
  VehicleListing,
  VehiclePayment,
} from '../types/evhub.ts';
import { formatINR, formatStatusLabel, formatVehicleTypeLabel } from '../utils/evLogic.ts';

interface MemberPortalProps {
  user: AuthUser;
  allApprovedVehicles: VehicleListing[];
  wishlistIds: Set<number>;
  onToggleWishlist: (vehicleId: number) => Promise<void>;
  onSelectVehicle: (v: VehicleListing) => void;
  onUserUpdated: (u: AuthUser) => void;
  onRefreshPublic: () => Promise<void>;
  onSignOut: () => void;
}

type MemberSection = 'listings' | 'wishlist' | 'payments' | 'complaints' | 'profile';

const PHOTO_PRESETS = [
  { label: 'Compact EV SUV (White)', url: '/src/assets/images/ev_car_nexon_1796935890706.jpg' },
  { label: 'Crossover EV SUV (Slate Blue)', url: '/src/assets/images/ev_car_mg_zs_1796935890731.jpg' },
  { label: 'Urban Electric Scooter', url: '/src/assets/images/ev_scooter_ather_1796935889827.jpg' },
  { label: 'Electric Street Bike', url: '/src/assets/images/ev_bike_revolt_1796935890671.jpg' },
];

export function MemberPortal({
  user,
  allApprovedVehicles,
  wishlistIds,
  onToggleWishlist,
  onSelectVehicle,
  onUserUpdated,
  onRefreshPublic,
  onSignOut,
}: MemberPortalProps) {
  const [section, setSection] = useState<MemberSection>('listings');
  const [myVehicles, setMyVehicles] = useState<VehicleListing[]>([]);
  const [payments, setPayments] = useState<VehiclePayment[]>([]);
  const [complaints, setComplaints] = useState<ComplaintEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add Vehicle form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [vType, setVType] = useState<'car' | 'scooter' | 'bike' | 'e_rickshaw'>('car');
  const [vBrand, setVBrand] = useState('');
  const [vModel, setVModel] = useState('');
  const [vYear, setVYear] = useState('2024');
  const [vBattery, setVBattery] = useState('30.2');
  const [vRange, setVRange] = useState('312');
  const [vPort, setVPort] = useState('CCS2');
  const [vHealth, setVHealth] = useState('95');
  const [vOdo, setVOdo] = useState('12500');
  const [vOwners, setVOwners] = useState('1');
  const [vRc, setVRc] = useState<'yes' | 'no'>('yes');
  const [vColor, setVColor] = useState('Pearl White');
  const [vChargeTime, setVChargeTime] = useState('6.0');
  const [vTopSpeed, setVTopSpeed] = useState('140');
  const [vPrice, setVPrice] = useState('');
  const [vCity, setVCity] = useState(user.city || 'Ahmedabad');
  const [vDesc, setVDesc] = useState('');
  const [vImg, setVImg] = useState(PHOTO_PRESETS[0].url);

  // Price edit inline state
  const [editingPriceId, setEditingPriceId] = useState<number | null>(null);
  const [editingPriceVal, setEditingPriceVal] = useState('');

  // Complaint form state
  const [compSubject, setCompSubject] = useState('');
  const [compDesc, setCompDesc] = useState('');

  // Profile & Change Password state
  const [profName, setProfName] = useState(user.fullName);
  const [profPhone, setProfPhone] = useState(user.phoneNo);
  const [profAddress, setProfAddress] = useState(user.address);
  const [profCity, setProfCity] = useState(user.city);
  const [profState, setProfState] = useState(user.state);
  const [profPin, setProfPin] = useState(user.pincode);
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');

  const loadPortalData = useCallback(async () => {
    setLoading(true);
    try {
      const [vehRes, payRes, compRes] = await Promise.all([
        apiRequest<{ vehicles: VehicleListing[] }>('/api/vehicles?scope=mine', {
          requireToken: true,
        }),
        apiRequest<{ payments: VehiclePayment[] }>('/api/payments/vehicle', {
          requireToken: true,
        }),
        apiRequest<{ complaints: ComplaintEntry[] }>('/api/complaints', {
          requireToken: true,
        }),
      ]);
      setMyVehicles(vehRes.vehicles);
      setPayments(payRes.payments);
      setComplaints(compRes.complaints);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load portal data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPortalData();
  }, [loadPortalData]);

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      await apiRequest('/api/vehicles', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({
          vehicleType: vType,
          brand: vBrand,
          model: vModel,
          manufactureYear: Number(vYear),
          batteryCapacityKwh: Number(vBattery),
          rangeKm: Number(vRange),
          chargingPortType: vPort,
          batteryHealthPercent: Number(vHealth),
          odometerReading: Number(vOdo),
          numOfOwners: Number(vOwners),
          rcAvailable: vRc,
          color: vColor,
          homeChargingTime: Number(vChargeTime),
          topSpeed: Number(vTopSpeed),
          price: Number(vPrice),
          city: vCity,
          description: vDesc,
          imgUrl: vImg,
        }),
      });
      setShowAddForm(false);
      setVBrand('');
      setVModel('');
      setVPrice('');
      setVDesc('');
      setFeedbackMsg('EV listing submitted for Admin verification.');
      await loadPortalData();
      await onRefreshPublic();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create vehicle listing.');
    }
  };

  const handleSavePrice = async (vehicleId: number) => {
    try {
      await apiRequest(`/api/vehicles/${vehicleId}`, {
        method: 'PUT',
        requireToken: true,
        body: JSON.stringify({ price: Number(editingPriceVal) }),
      });
      setEditingPriceId(null);
      setFeedbackMsg('Listing price updated.');
      await loadPortalData();
      await onRefreshPublic();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update price.');
    }
  };

  const handleRemoveVehicle = async (vehicleId: number) => {
    try {
      await apiRequest(`/api/vehicles/${vehicleId}?mode=deactivate`, {
        method: 'DELETE',
        requireToken: true,
      });
      setFeedbackMsg('Vehicle listing deactivated.');
      await loadPortalData();
      await onRefreshPublic();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to deactivate vehicle.');
    }
  };

  const handleCreateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await apiRequest('/api/complaints', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({ subject: compSubject, description: compDesc }),
      });
      setCompSubject('');
      setCompDesc('');
      setFeedbackMsg('Complaint registered. Admin will review and respond.');
      await loadPortalData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to register complaint.');
    }
  };

  const handleDeleteComplaint = async (complaintId: number) => {
    try {
      await apiRequest(`/api/complaints/${complaintId}`, {
        method: 'DELETE',
        requireToken: true,
      });
      setFeedbackMsg('Complaint removed.');
      await loadPortalData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove complaint.');
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await apiRequest<{ user: AuthUser }>('/api/auth/profile', {
        method: 'PUT',
        requireToken: true,
        body: JSON.stringify({
          fullName: profName,
          phoneNo: profPhone,
          address: profAddress,
          city: profCity,
          state: profState,
          pincode: profPin,
        }),
      });
      onUserUpdated(res.user);
      setFeedbackMsg('Member profile saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update profile.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/change-password', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({ currentPassword: curPass, newPassword: newPass }),
      });
      setCurPass('');
      setNewPass('');
      setFeedbackMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to change password.');
    }
  };

  const wishlistVehicles = allApprovedVehicles.filter((v) => wishlistIds.has(v.vehicleId));

  const navItems: Array<{ key: MemberSection; label: string; icon: typeof Car }> = [
    { key: 'listings', label: 'My EV Listings', icon: Car },
    { key: 'wishlist', label: `Wishlist (${wishlistVehicles.length})`, icon: Heart },
    { key: 'payments', label: 'Payments', icon: CreditCard },
    { key: 'complaints', label: 'Complaints', icon: ShieldAlert },
    { key: 'profile', label: 'Profile & Security', icon: User },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 bg-white border border-[#E2E8EE] rounded-xl p-4 space-y-4">
          <div className="pb-3 border-b border-[#E2E8EE]">
            <p className="text-xs text-[#0B6E4F] font-semibold">Member Workspace</p>
            <h1 className="text-lg font-bold text-[#0F172A] mt-0.5 truncate">{user.fullName}</h1>
            <p className="text-xs text-[#64748B] truncate">{user.email}</p>
          </div>

          <nav aria-label="Member portal navigation" className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setSection(item.key);
                    setErrorMsg(null);
                    setFeedbackMsg(null);
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[42px] ${
                    active
                      ? 'bg-[#0B6E4F] text-white'
                      : 'text-[#334155] hover:bg-[#F1F4F6]'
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

        {/* Main Content Viewport */}
        <div className="lg:col-span-9 space-y-6">
          {feedbackMsg && (
            <div role="status" className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46]">
              {feedbackMsg}
            </div>
          )}
          {errorMsg && (
            <div role="alert" className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]">
              {errorMsg}
            </div>
          )}

          {/* LISTINGS SECTION */}
          {section === 'listings' && (
            <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#0F172A]">My Used EV Listings</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    List electric vehicles for sale, negotiate and adjust price, or track Admin
                    verification.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddForm((p) => !p)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-xs font-semibold min-h-[42px] whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  {showAddForm ? 'Close Form' : 'List New EV'}
                </button>
              </div>

              {showAddForm && (
                <form
                  onSubmit={handleAddVehicle}
                  className="p-5 bg-[#F8FAFB] border border-[#E2E8EE] rounded-xl space-y-4"
                >
                  <h3 className="text-sm font-bold text-[#0F172A]">New Electric Vehicle Details</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="v-type" className="block text-xs font-medium text-[#334155] mb-1">
                        Vehicle Type
                      </label>
                      <select
                        id="v-type"
                        value={vType}
                        onChange={(e) =>
                          setVType(e.target.value as 'car' | 'scooter' | 'bike' | 'e_rickshaw')
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      >
                        <option value="car">Electric Car</option>
                        <option value="scooter">Electric Scooter</option>
                        <option value="bike">Electric Bike</option>
                        <option value="e_rickshaw">E-Rickshaw</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="v-brand" className="block text-xs font-medium text-[#334155] mb-1">
                        Brand
                      </label>
                      <input
                        id="v-brand"
                        type="text"
                        required
                        value={vBrand}
                        onChange={(e) => setVBrand(e.target.value)}
                        placeholder="Tata"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="v-model" className="block text-xs font-medium text-[#334155] mb-1">
                        Model
                      </label>
                      <input
                        id="v-model"
                        type="text"
                        required
                        value={vModel}
                        onChange={(e) => setVModel(e.target.value)}
                        placeholder="Punch EV LR"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label htmlFor="v-year" className="block text-xs font-medium text-[#334155] mb-1">
                        Year
                      </label>
                      <input
                        id="v-year"
                        type="number"
                        required
                        min={2015}
                        max={2027}
                        value={vYear}
                        onChange={(e) => setVYear(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label htmlFor="v-battery" className="block text-xs font-medium text-[#334155] mb-1">
                        Battery (kWh)
                      </label>
                      <input
                        id="v-battery"
                        type="number"
                        step="0.1"
                        required
                        value={vBattery}
                        onChange={(e) => setVBattery(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label htmlFor="v-range" className="block text-xs font-medium text-[#334155] mb-1">
                        Range (km)
                      </label>
                      <input
                        id="v-range"
                        type="number"
                        value={vRange}
                        onChange={(e) => setVRange(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label htmlFor="v-health" className="block text-xs font-medium text-[#334155] mb-1">
                        Battery Health (%)
                      </label>
                      <input
                        id="v-health"
                        type="number"
                        min={1}
                        max={100}
                        value={vHealth}
                        onChange={(e) => setVHealth(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label htmlFor="v-port" className="block text-xs font-medium text-[#334155] mb-1">
                        Charging Port
                      </label>
                      <input
                        id="v-port"
                        type="text"
                        required
                        value={vPort}
                        onChange={(e) => setVPort(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="v-odo" className="block text-xs font-medium text-[#334155] mb-1">
                        Odometer (km)
                      </label>
                      <input
                        id="v-odo"
                        type="number"
                        required
                        value={vOdo}
                        onChange={(e) => setVOdo(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label htmlFor="v-charge" className="block text-xs font-medium text-[#334155] mb-1">
                        Home Charge (hrs)
                      </label>
                      <input
                        id="v-charge"
                        type="number"
                        step="0.1"
                        required
                        value={vChargeTime}
                        onChange={(e) => setVChargeTime(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label htmlFor="v-price" className="block text-xs font-medium text-[#334155] mb-1">
                        Price (INR)
                      </label>
                      <input
                        id="v-price"
                        type="number"
                        required
                        min={1000}
                        value={vPrice}
                        onChange={(e) => setVPrice(e.target.value)}
                        placeholder="950000"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label htmlFor="v-city" className="block text-xs font-medium text-[#334155] mb-1">
                        City
                      </label>
                      <input
                        id="v-city"
                        type="text"
                        required
                        value={vCity}
                        onChange={(e) => setVCity(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="v-owners" className="block text-xs font-medium text-[#334155] mb-1">
                        Owner #
                      </label>
                      <input
                        id="v-owners"
                        type="number"
                        min={1}
                        value={vOwners}
                        onChange={(e) => setVOwners(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label htmlFor="v-rc" className="block text-xs font-medium text-[#334155] mb-1">
                        RC Available
                      </label>
                      <select
                        id="v-rc"
                        value={vRc}
                        onChange={(e) => setVRc(e.target.value as 'yes' | 'no')}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      >
                        <option value="yes">Yes</option>
                        <option value="no">No</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="v-photo" className="block text-xs font-medium text-[#334155] mb-1">
                        Vehicle Photo
                      </label>
                      <select
                        id="v-photo"
                        value={vImg}
                        onChange={(e) => setVImg(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      >
                        {PHOTO_PRESETS.map((p) => (
                          <option key={p.url} value={p.url}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="v-color" className="block text-xs font-medium text-[#334155] mb-1">
                        Colour &amp; Top Speed (km/h)
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="v-color"
                          type="text"
                          value={vColor}
                          onChange={(e) => setVColor(e.target.value)}
                          placeholder="Colour"
                          className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                        />
                        <input
                          aria-label="Top speed in km/h"
                          type="number"
                          value={vTopSpeed}
                          onChange={(e) => setVTopSpeed(e.target.value)}
                          placeholder="140"
                          className="w-24 px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white font-mono"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="v-desc" className="block text-xs font-medium text-[#334155] mb-1">
                        Short Description
                      </label>
                      <input
                        id="v-desc"
                        type="text"
                        maxLength={200}
                        value={vDesc}
                        onChange={(e) => setVDesc(e.target.value)}
                        placeholder="Complete service history, home wallbox included..."
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-xs font-semibold min-h-[42px]"
                  >
                    Submit EV for Admin Approval
                  </button>
                </form>
              )}

              {loading ? (
                <p className="text-sm text-[#64748B]">Loading your EV listings...</p>
              ) : myVehicles.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-[#CBD5E1] rounded-xl">
                  <p className="text-sm text-[#475569]">
                    You haven’t listed any electric vehicles yet.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8EE] text-[#64748B]">
                        <th className="py-3 pr-4 font-semibold">Vehicle</th>
                        <th className="py-3 px-3 font-semibold">Specs</th>
                        <th className="py-3 px-3 font-semibold text-right">Price</th>
                        <th className="py-3 px-3 font-semibold">Status</th>
                        <th className="py-3 pl-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8EE]">
                      {myVehicles.map((v) => (
                        <tr key={v.vehicleId} className="hover:bg-[#F8FAFB]">
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-[#0F172A]">
                              {v.brand} {v.model}
                            </p>
                            <p className="text-[#64748B]">
                              {formatVehicleTypeLabel(v.vehicleType)} · {v.manufactureYear} ·{' '}
                              {v.city}
                            </p>
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums text-[#334155]">
                            {v.batteryCapacityKwh} kWh · {v.rangeKm ?? '—'} km ·{' '}
                            {v.odometerReading.toLocaleString('en-IN')} km
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#0F172A]">
                            {editingPriceId === v.vehicleId ? (
                              <div className="inline-flex items-center gap-1">
                                <input
                                  aria-label="Updated price"
                                  type="number"
                                  value={editingPriceVal}
                                  onChange={(e) => setEditingPriceVal(e.target.value)}
                                  className="w-24 px-2 py-1 border border-[#CBD5E1] rounded text-right"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSavePrice(v.vehicleId)}
                                  className="px-2 py-1 bg-[#0B6E4F] text-white rounded text-[11px]"
                                >
                                  Save
                                </button>
                              </div>
                            ) : (
                              formatINR(v.price)
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`font-semibold ${
                                v.verifyStatus === 'approved'
                                  ? 'text-[#0B6E4F]'
                                  : v.verifyStatus === 'rejected'
                                    ? 'text-[#DC2626]'
                                    : v.verifyStatus === 'sold'
                                      ? 'text-[#0F172A]'
                                      : 'text-[#D97706]'
                              }`}
                            >
                              {formatStatusLabel(v.verifyStatus)}
                            </span>
                            {v.rejectionReason && (
                              <p className="text-[11px] text-[#DC2626] mt-0.5">
                                {v.rejectionReason}
                              </p>
                            )}
                          </td>
                          <td className="py-3 pl-3 text-right space-x-2 whitespace-nowrap">
                            {v.verifyStatus !== 'sold' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPriceId(v.vehicleId);
                                    setEditingPriceVal(String(v.price));
                                  }}
                                  className="text-[#0B6E4F] font-semibold hover:underline"
                                >
                                  Edit Price
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveVehicle(v.vehicleId)}
                                  className="text-[#DC2626] font-semibold hover:underline"
                                >
                                  Deactivate
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* WISHLIST SECTION */}
          {section === 'wishlist' && (
            <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-5">
              <h2 className="text-xl font-bold text-[#0F172A]">Saved Wishlist</h2>
              {wishlistVehicles.length === 0 ? (
                <p className="text-sm text-[#475569]">
                  No electric vehicles saved yet. Click the heart icon on any Marketplace EV to save
                  it here.
                </p>
              ) : (
                <div className="divide-y divide-[#E2E8EE]">
                  {wishlistVehicles.map((ev) => (
                    <div
                      key={ev.vehicleId}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#0F172A]">
                          {ev.brand} {ev.model} ({ev.manufactureYear})
                        </p>
                        <p className="text-xs text-[#64748B] font-mono tabular-nums mt-0.5">
                          {formatINR(ev.price)} · {ev.city} · {ev.rangeKm ?? '—'} km range
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectVehicle(ev)}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0B6E4F] rounded-lg"
                        >
                          Inspect / Buy
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleWishlist(ev.vehicleId)}
                          className="px-3 py-2 text-xs font-semibold text-[#DC2626] border border-[#FECACA] rounded-lg"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PAYMENTS SECTION */}
          {section === 'payments' && (
            <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[#0F172A]">Vehicle Payment History</h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  All purchase and sale transactions recorded in TBL_Vehi_Pay.
                </p>
              </div>
              {payments.length === 0 ? (
                <p className="text-sm text-[#475569]">No vehicle payments recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8EE] text-[#64748B]">
                        <th className="py-3 pr-4 font-semibold">Transaction ID</th>
                        <th className="py-3 px-3 font-semibold">Vehicle</th>
                        <th className="py-3 px-3 font-semibold">Buyer / Seller</th>
                        <th className="py-3 px-3 font-semibold">Mode</th>
                        <th className="py-3 px-3 font-semibold text-right">Amount</th>
                        <th className="py-3 pl-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8EE]">
                      {payments.map((p) => (
                        <tr key={p.paymentId}>
                          <td className="py-3 pr-4 font-mono text-[#0F172A]">
                            {p.transactionId ?? `PAY-${p.paymentId}`}
                          </td>
                          <td className="py-3 px-3 font-semibold text-[#0F172A]">
                            {p.vehicleTitle}
                          </td>
                          <td className="py-3 px-3 text-[#475569]">
                            {p.buyerName} → {p.sellerName}
                          </td>
                          <td className="py-3 px-3 uppercase font-mono text-[#475569]">
                            {p.paymentMode.replace('_', ' ')}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                            {formatINR(p.amount)}
                          </td>
                          <td className="py-3 pl-3 font-semibold text-[#0B6E4F]">
                            {formatStatusLabel(p.paymentStatus)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* COMPLAINTS SECTION */}
          {section === 'complaints' && (
            <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-6">
              <div>
                <h2 className="text-xl font-bold text-[#0F172A]">Support &amp; Complaints</h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Register a complaint, track Admin resolutions, or withdraw open tickets.
                </p>
              </div>

              <form onSubmit={handleCreateComplaint} className="space-y-3 bg-[#F8FAFB] border border-[#E2E8EE] rounded-xl p-4">
                <div>
                  <label htmlFor="m-comp-sub" className="block text-xs font-medium text-[#334155] mb-1">
                    Subject
                  </label>
                  <input
                    id="m-comp-sub"
                    type="text"
                    required
                    maxLength={150}
                    value={compSubject}
                    onChange={(e) => setCompSubject(e.target.value)}
                    placeholder="e.g. Verification query on my EV listing"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="m-comp-desc" className="block text-xs font-medium text-[#334155] mb-1">
                    Full Details
                  </label>
                  <textarea
                    id="m-comp-desc"
                    required
                    rows={3}
                    value={compDesc}
                    onChange={(e) => setCompDesc(e.target.value)}
                    placeholder="Describe your issue clearly..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-xs font-semibold min-h-[42px]"
                >
                  <MessageSquare className="w-4 h-4" aria-hidden="true" />
                  Submit Complaint
                </button>
              </form>

              <div className="divide-y divide-[#E2E8EE]">
                {complaints.length === 0 ? (
                  <p className="text-sm text-[#475569] py-4">No complaints registered.</p>
                ) : (
                  complaints.map((c) => (
                    <div key={c.complaintId} className="py-4 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-[#0F172A]">{c.subject}</p>
                          <p className="text-xs text-[#64748B]">
                            Status:{' '}
                            <span className="font-semibold text-[#0B6E4F]">
                              {formatStatusLabel(c.status)}
                            </span>{' '}
                            · Raised {new Date(c.raisedOn).toLocaleDateString('en-IN')}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Delete complaint ${c.subject}`}
                          onClick={() => handleDeleteComplaint(c.complaintId)}
                          className="text-[#64748B] hover:text-[#DC2626] p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-[#334155]">{c.description}</p>
                      {c.adminResponse && (
                        <div className="p-3 bg-[#F8FAFB] border border-[#E2E8EE] rounded-lg text-xs">
                          <p className="font-semibold text-[#0F172A]">Admin Resolution</p>
                          <p className="text-[#334155] mt-0.5">{c.adminResponse}</p>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* PROFILE & SECURITY SECTION */}
          {section === 'profile' && (
            <div className="space-y-6">
              <form
                onSubmit={handleUpdateProfile}
                className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-4"
              >
                <h2 className="text-xl font-bold text-[#0F172A]">Member Profile</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="mp-name" className="block text-xs font-medium text-[#334155] mb-1">
                      Full Name
                    </label>
                    <input
                      id="mp-name"
                      type="text"
                      required
                      value={profName}
                      onChange={(e) => setProfName(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                  <div>
                    <label htmlFor="mp-phone" className="block text-xs font-medium text-[#334155] mb-1">
                      Mobile Number
                    </label>
                    <input
                      id="mp-phone"
                      type="tel"
                      required
                      value={profPhone}
                      onChange={(e) => setProfPhone(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="mp-addr" className="block text-xs font-medium text-[#334155] mb-1">
                      Address
                    </label>
                    <input
                      id="mp-addr"
                      type="text"
                      required
                      value={profAddress}
                      onChange={(e) => setProfAddress(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                  <div>
                    <label htmlFor="mp-city" className="block text-xs font-medium text-[#334155] mb-1">
                      City
                    </label>
                    <input
                      id="mp-city"
                      type="text"
                      required
                      value={profCity}
                      onChange={(e) => setProfCity(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="mp-state" className="block text-xs font-medium text-[#334155] mb-1">
                        State
                      </label>
                      <input
                        id="mp-state"
                        type="text"
                        required
                        value={profState}
                        onChange={(e) => setProfState(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                      />
                    </div>
                    <div>
                      <label htmlFor="mp-pin" className="block text-xs font-medium text-[#334155] mb-1">
                        Pincode
                      </label>
                      <input
                        id="mp-pin"
                        type="text"
                        required
                        maxLength={6}
                        value={profPin}
                        onChange={(e) => setProfPin(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] font-mono"
                      />
                    </div>
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-xs font-semibold min-h-[42px]"
                >
                  Save Profile Changes
                </button>
              </form>

              <form
                onSubmit={handleChangePassword}
                className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-4"
              >
                <h3 className="text-base font-bold text-[#0F172A]">Change Password</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="mp-cur-pass" className="block text-xs font-medium text-[#334155] mb-1">
                      Current Password
                    </label>
                    <input
                      id="mp-cur-pass"
                      type="password"
                      required
                      value={curPass}
                      onChange={(e) => setCurPass(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                  <div>
                    <label htmlFor="mp-new-pass" className="block text-xs font-medium text-[#334155] mb-1">
                      New Password (min 6 chars)
                    </label>
                    <input
                      id="mp-new-pass"
                      type="password"
                      required
                      minLength={6}
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold min-h-[42px]"
                >
                  Update Password
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
