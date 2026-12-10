// src/components/AdminPortal.tsx
// Complete Admin Moderation & Management Console (Section 3.1.1)
import { useCallback, useEffect, useState } from 'react';
import {
  Car,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessageSquare,
  ShieldAlert,
  Users,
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
  FeedbackEntry,
  VehicleListing,
  VehiclePayment,
} from '../types/evhub.ts';
import { formatINR, formatStatusLabel } from '../utils/evLogic.ts';

interface AdminPortalProps {
  user: AuthUser;
  onRefreshPublic: () => Promise<void>;
  onSignOut: () => void;
}

type AdminSection =
  | 'overview'
  | 'vehicles'
  | 'chargers'
  | 'users'
  | 'ads'
  | 'payments'
  | 'complaints'
  | 'feedback';

interface AdminMemberRow {
  memberId: number;
  role: string;
  fullName: string;
  email: string;
  phoneNo: string;
  city: string;
  state: string;
  accountStatus: string;
  deactivationReason: string | null;
}

interface AdminCpoRow {
  cpoId: number;
  ownerName: string;
  email: string;
  phoneNo: string;
  city: string;
  idProofType: string;
  idProofNum: string;
  accountStatus: string;
  deactivationReason: string | null;
}

export function AdminPortal({ user, onRefreshPublic, onSignOut }: AdminPortalProps) {
  const [section, setSection] = useState<AdminSection>('overview');
  const [vehicles, setVehicles] = useState<VehicleListing[]>([]);
  const [chargers, setChargers] = useState<ChargingPoint[]>([]);
  const [members, setMembers] = useState<AdminMemberRow[]>([]);
  const [cpos, setCpos] = useState<AdminCpoRow[]>([]);
  const [plans, setPlans] = useState<AdvtPlan[]>([]);
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [vehPays, setVehPays] = useState<VehiclePayment[]>([]);
  const [adPays, setAdPays] = useState<AdvtPayment[]>([]);
  const [complaints, setComplaints] = useState<ComplaintEntry[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackEntry[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // New Ad Plan form
  const [planName, setPlanName] = useState('');
  const [planFormat, setPlanFormat] = useState<'image' | 'gif' | 'video'>('image');
  const [planLocation, setPlanLocation] = useState<
    'home_page' | 'while_searching' | 'station_page' | 'other'
  >('home_page');
  const [planPrice, setPlanPrice] = useState('699');

  // Complaint resolution draft map
  const [responseDrafts, setResponseDrafts] = useState<Record<number, string>>({});

  const loadAll = useCallback(async () => {
    try {
      const [vRes, cRes, uRes, pRes, aRes, vpRes, apRes, compRes, fbRes] = await Promise.all([
        apiRequest<{ vehicles: VehicleListing[] }>('/api/vehicles?scope=admin', {
          requireToken: true,
        }),
        apiRequest<{ chargingPoints: ChargingPoint[] }>('/api/charging-points?scope=admin', {
          requireToken: true,
        }),
        apiRequest<{ members: AdminMemberRow[]; cpos: AdminCpoRow[] }>('/api/admin/users', {
          requireToken: true,
        }),
        apiRequest<{ plans: AdvtPlan[] }>('/api/advt-plans?scope=admin', {
          requireToken: true,
        }),
        apiRequest<{ advertisements: Advertisement[] }>('/api/advertisements?scope=admin', {
          requireToken: true,
        }),
        apiRequest<{ payments: VehiclePayment[] }>('/api/payments/vehicle', {
          requireToken: true,
        }),
        apiRequest<{ payments: AdvtPayment[] }>('/api/payments/advertisement', {
          requireToken: true,
        }),
        apiRequest<{ complaints: ComplaintEntry[] }>('/api/complaints', {
          requireToken: true,
        }),
        apiRequest<{ feedback: FeedbackEntry[] }>('/api/feedback'),
      ]);

      setVehicles(vRes.vehicles);
      setChargers(cRes.chargingPoints);
      setMembers(uRes.members);
      setCpos(uRes.cpos);
      setPlans(pRes.plans);
      setAds(aRes.advertisements);
      setVehPays(vpRes.payments);
      setAdPays(apRes.payments);
      setComplaints(compRes.complaints);
      setFeedbacks(fbRes.feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Admin console data.');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const updateVehicleStatus = async (
    vehicleId: number,
    status: string,
    rejectionReason?: string,
  ) => {
    try {
      await apiRequest(`/api/admin/vehicles/${vehicleId}/status`, {
        method: 'PATCH',
        requireToken: true,
        body: JSON.stringify({ status, rejectionReason }),
      });
      setNotice(`Vehicle #${vehicleId} marked as ${status}.`);
      await loadAll();
      await onRefreshPublic();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update vehicle status.');
    }
  };

  const updateChargerStatus = async (cpId: number, status: string, adminRemarks?: string) => {
    try {
      await apiRequest(`/api/admin/charging-points/${cpId}/status`, {
        method: 'PATCH',
        requireToken: true,
        body: JSON.stringify({ status, adminRemarks }),
      });
      setNotice(`Charging Point #${cpId} marked as ${status}.`);
      await loadAll();
      await onRefreshPublic();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update charging point.');
    }
  };

  const toggleUserStatus = async (
    type: 'member' | 'cpo',
    id: number,
    currentStatus: string,
  ) => {
    const nextStatus = currentStatus === 'active' ? 'deactivated' : 'active';
    try {
      await apiRequest(`/api/admin/users/${type}/${id}/status`, {
        method: 'PATCH',
        requireToken: true,
        body: JSON.stringify({
          accountStatus: nextStatus,
          deactivationReason: nextStatus === 'deactivated' ? 'Admin policy review' : null,
        }),
      });
      setNotice(`${type.toUpperCase()} #${id} is now ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user status.');
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/advt-plans', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({
          planName,
          advtFormat: planFormat,
          location: planLocation,
          price: Number(planPrice),
        }),
      });
      setPlanName('');
      setNotice('Advertisement plan created.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create ad plan.');
    }
  };

  const togglePlanStatus = async (plan: AdvtPlan) => {
    const nextStatus = plan.planStatus === 'active' ? 'inactive' : 'active';
    try {
      await apiRequest(`/api/advt-plans/${plan.planId}`, {
        method: 'PATCH',
        requireToken: true,
        body: JSON.stringify({ planStatus: nextStatus }),
      });
      setNotice(`Plan "${plan.planName}" set to ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update plan status.');
    }
  };

  const toggleAdStatus = async (ad: Advertisement) => {
    const nextStatus = ad.status === 'active' ? 'deactivated' : 'active';
    try {
      await apiRequest(`/api/advertisements/${ad.advtId}/status`, {
        method: 'PATCH',
        requireToken: true,
        body: JSON.stringify({ status: nextStatus }),
      });
      setNotice(`Advertisement #${ad.advtId} set to ${nextStatus}.`);
      await loadAll();
      await onRefreshPublic();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update advertisement.');
    }
  };

  const handleResolveComplaint = async (complaintId: number) => {
    const adminResponse = (responseDrafts[complaintId] ?? '').trim();
    if (!adminResponse) {
      setError('Enter a resolution response before resolving the complaint.');
      return;
    }
    try {
      await apiRequest(`/api/admin/complaints/${complaintId}`, {
        method: 'PATCH',
        requireToken: true,
        body: JSON.stringify({ status: 'resolved', adminResponse }),
      });
      setNotice(`Complaint #${complaintId} resolved.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resolve complaint.');
    }
  };

  const pendingVehiclesCount = vehicles.filter((v) => v.verifyStatus === 'pending').length;
  const pendingChargersCount = chargers.filter((c) => c.verifyStatus === 'pending').length;
  const openComplaintsCount = complaints.filter((c) => c.status !== 'resolved').length;
  const totalRevenue =
    vehPays.reduce((s, p) => s + p.amount, 0) + adPays.reduce((s, p) => s + p.amount, 0);

  const navItems: Array<{ key: AdminSection; label: string; icon: typeof LayoutDashboard }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'vehicles', label: `Vehicles (${pendingVehiclesCount} pending)`, icon: Car },
    { key: 'chargers', label: `Chargers (${pendingChargersCount} pending)`, icon: Zap },
    { key: 'users', label: 'Members & CPOs', icon: Users },
    { key: 'ads', label: 'Ad Plans & Ads', icon: Megaphone },
    { key: 'payments', label: 'Payments', icon: CreditCard },
    { key: 'complaints', label: `Complaints (${openComplaintsCount})`, icon: ShieldAlert },
    { key: 'feedback', label: 'Feedback', icon: MessageSquare },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 bg-white border border-[#E2E8EE] rounded-xl p-4 space-y-4">
          <div className="pb-3 border-b border-[#E2E8EE]">
            <p className="text-xs text-[#0B6E4F] font-semibold">Admin Console</p>
            <h1 className="text-lg font-bold text-[#0F172A] mt-0.5 truncate">{user.fullName}</h1>
            <p className="text-xs text-[#64748B] truncate">{user.email}</p>
          </div>

          <nav aria-label="Admin console navigation" className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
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
                    active ? 'bg-[#0F172A] text-white' : 'text-[#334155] hover:bg-[#F1F4F6]'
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

        {/* Main Panel */}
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

          {/* OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 grid grid-cols-2 sm:grid-cols-4 gap-6">
                <div>
                  <p className="font-mono tabular-nums text-2xl font-bold text-[#0F172A]">
                    {pendingVehiclesCount}
                  </p>
                  <p className="text-xs text-[#64748B] mt-1">Pending EV Listings</p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-2xl font-bold text-[#0F172A]">
                    {pendingChargersCount}
                  </p>
                  <p className="text-xs text-[#64748B] mt-1">Pending Charging Points</p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-2xl font-bold text-[#0F172A]">
                    {openComplaintsCount}
                  </p>
                  <p className="text-xs text-[#64748B] mt-1">Open Complaints</p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-2xl font-bold text-[#0B6E4F]">
                    {formatINR(totalRevenue)}
                  </p>
                  <p className="text-xs text-[#64748B] mt-1">Tracked Payment Volume</p>
                </div>
              </div>

              <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-bold text-[#0F172A]">Moderation Action Queue</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <button
                    type="button"
                    onClick={() => setSection('vehicles')}
                    className="text-left p-4 rounded-lg border border-[#E2E8EE] hover:border-[#0B6E4F]"
                  >
                    <p className="font-semibold text-[#0F172A]">Review EV Listings</p>
                    <p className="text-[#64748B] mt-1">
                      {pendingVehiclesCount} awaiting approval across {vehicles.length} total
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('chargers')}
                    className="text-left p-4 rounded-lg border border-[#E2E8EE] hover:border-[#0B6E4F]"
                  >
                    <p className="font-semibold text-[#0F172A]">Verify Charging Stations</p>
                    <p className="text-[#64748B] mt-1">
                      {pendingChargersCount} utility bills awaiting review
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('complaints')}
                    className="text-left p-4 rounded-lg border border-[#E2E8EE] hover:border-[#0B6E4F]"
                  >
                    <p className="font-semibold text-[#0F172A]">Resolve Complaints</p>
                    <p className="text-[#64748B] mt-1">
                      {openComplaintsCount} open tickets from Members &amp; CPOs
                    </p>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* VEHICLES MODERATION */}
          {section === 'vehicles' && (
            <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-5">
              <h2 className="text-xl font-bold text-[#0F172A]">Vehicle Listings Approval</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8EE] text-[#64748B]">
                      <th className="py-3 pr-4 font-semibold">Vehicle &amp; Seller</th>
                      <th className="py-3 px-3 font-semibold text-right">Price</th>
                      <th className="py-3 px-3 font-semibold">Status</th>
                      <th className="py-3 pl-3 font-semibold text-right">Moderation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8EE]">
                    {vehicles.map((v) => (
                      <tr key={v.vehicleId}>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#0F172A]">
                            {v.brand} {v.model} ({v.manufactureYear})
                          </p>
                          <p className="text-[#64748B]">
                            Seller: {v.sellerName} · {v.city} · {v.batteryCapacityKwh} kWh
                          </p>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                          {formatINR(v.price)}
                        </td>
                        <td className="py-3 px-3 font-semibold">
                          {formatStatusLabel(v.verifyStatus)}
                        </td>
                        <td className="py-3 pl-3 text-right space-x-2 whitespace-nowrap">
                          {v.verifyStatus !== 'approved' && v.verifyStatus !== 'sold' && (
                            <button
                              type="button"
                              onClick={() => updateVehicleStatus(v.vehicleId, 'approved')}
                              className="px-2.5 py-1.5 rounded bg-[#0B6E4F] text-white font-semibold"
                            >
                              Approve
                            </button>
                          )}
                          {v.verifyStatus === 'pending' && (
                            <button
                              type="button"
                              onClick={() =>
                                updateVehicleStatus(
                                  v.vehicleId,
                                  'rejected',
                                  'Incomplete battery or RC verification',
                                )
                              }
                              className="px-2.5 py-1.5 rounded border border-[#FECACA] text-[#DC2626] font-semibold"
                            >
                              Reject
                            </button>
                          )}
                          {v.verifyStatus === 'approved' && (
                            <button
                              type="button"
                              onClick={() => updateVehicleStatus(v.vehicleId, 'deactivated')}
                              className="px-2.5 py-1.5 rounded border border-[#CBD5E1] text-[#334155] font-semibold"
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

          {/* CHARGING POINT VERIFICATION */}
          {section === 'chargers' && (
            <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-5">
              <h2 className="text-xl font-bold text-[#0F172A]">
                Charging Point Ownership Verification
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8EE] text-[#64748B]">
                      <th className="py-3 pr-4 font-semibold">Station &amp; CPO</th>
                      <th className="py-3 px-3 font-semibold">Electricity Bill Proof</th>
                      <th className="py-3 px-3 font-semibold">Status</th>
                      <th className="py-3 pl-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8EE]">
                    {chargers.map((cp) => (
                      <tr key={cp.cpId}>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#0F172A]">{cp.stationName}</p>
                          <p className="text-[#64748B]">
                            {cp.operatorName} · {cp.city} · {cp.connectorType} ({cp.powerKwh} kW)
                          </p>
                        </td>
                        <td className="py-3 px-3 font-mono text-[#334155]">
                          <p>{cp.consumerNum ?? '—'}</p>
                          <p className="font-sans text-[#64748B]">Owner: {cp.billOwnerName ?? '—'}</p>
                        </td>
                        <td className="py-3 px-3 font-semibold">
                          {formatStatusLabel(cp.verifyStatus)}
                        </td>
                        <td className="py-3 pl-3 text-right space-x-2 whitespace-nowrap">
                          {cp.verifyStatus !== 'verified' && (
                            <button
                              type="button"
                              onClick={() =>
                                updateChargerStatus(
                                  cp.cpId,
                                  'verified',
                                  'Electricity consumer number verified by Admin',
                                )
                              }
                              className="px-2.5 py-1.5 rounded bg-[#0B6E4F] text-white font-semibold"
                            >
                              Verify
                            </button>
                          )}
                          {cp.verifyStatus === 'pending' && (
                            <button
                              type="button"
                              onClick={() =>
                                updateChargerStatus(
                                  cp.cpId,
                                  'rejected',
                                  'Consumer name mismatch with CPO profile',
                                )
                              }
                              className="px-2.5 py-1.5 rounded border border-[#FECACA] text-[#DC2626] font-semibold"
                            >
                              Reject
                            </button>
                          )}
                          {cp.verifyStatus === 'verified' && (
                            <button
                              type="button"
                              onClick={() =>
                                updateChargerStatus(cp.cpId, 'deactivated', 'Temporarily deactivated')
                              }
                              className="px-2.5 py-1.5 rounded border border-[#CBD5E1] text-[#334155] font-semibold"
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

          {/* MEMBERS & CPOS */}
          {section === 'users' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-bold text-[#0F172A]">Registered Members</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8EE] text-[#64748B]">
                        <th className="py-2.5 pr-4 font-semibold">Name &amp; Email</th>
                        <th className="py-2.5 px-3 font-semibold">Phone &amp; City</th>
                        <th className="py-2.5 px-3 font-semibold">Status</th>
                        <th className="py-2.5 pl-3 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8EE]">
                      {members.map((m) => (
                        <tr key={m.memberId}>
                          <td className="py-2.5 pr-4">
                            <p className="font-semibold text-[#0F172A]">{m.fullName}</p>
                            <p className="text-[#64748B]">{m.email}</p>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[#334155]">
                            {m.phoneNo} · <span className="font-sans">{m.city}</span>
                          </td>
                          <td className="py-2.5 px-3 font-semibold">
                            {formatStatusLabel(m.accountStatus)}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            {m.role !== 'admin' && (
                              <button
                                type="button"
                                onClick={() =>
                                  toggleUserStatus('member', m.memberId, m.accountStatus)
                                }
                                className="font-semibold text-[#0B6E4F] hover:underline"
                              >
                                {m.accountStatus === 'active' ? 'Deactivate' : 'Reactivate'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-bold text-[#0F172A]">
                  Charging Point Operators (CPOs)
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8EE] text-[#64748B]">
                        <th className="py-2.5 pr-4 font-semibold">Operator</th>
                        <th className="py-2.5 px-3 font-semibold">Identity Proof</th>
                        <th className="py-2.5 px-3 font-semibold">Status</th>
                        <th className="py-2.5 pl-3 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8EE]">
                      {cpos.map((c) => (
                        <tr key={c.cpoId}>
                          <td className="py-2.5 pr-4">
                            <p className="font-semibold text-[#0F172A]">{c.ownerName}</p>
                            <p className="text-[#64748B]">
                              {c.email} · {c.city}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[#334155]">
                            {c.idProofType.toUpperCase()}: {c.idProofNum}
                          </td>
                          <td className="py-2.5 px-3 font-semibold">
                            {formatStatusLabel(c.accountStatus)}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() => toggleUserStatus('cpo', c.cpoId, c.accountStatus)}
                              className="font-semibold text-[#0B6E4F] hover:underline"
                            >
                              {c.accountStatus === 'active' ? 'Deactivate' : 'Reactivate'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* AD PLANS & ADVERTISEMENTS */}
          {section === 'ads' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-5">
                <h2 className="text-xl font-bold text-[#0F172A]">Advertisement Plans</h2>
                <form onSubmit={handleCreatePlan} className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-[#F8FAFB] border border-[#E2E8EE] rounded-xl p-4">
                  <input
                    aria-label="Plan name"
                    type="text"
                    required
                    value={planName}
                    onChange={(e) => setPlanName(e.target.value)}
                    placeholder="Plan Name"
                    className="px-3 py-2 text-xs rounded-lg border border-[#CBD5E1] bg-white"
                  />
                  <select
                    aria-label="Advertisement format"
                    value={planFormat}
                    onChange={(e) => setPlanFormat(e.target.value as 'image' | 'gif' | 'video')}
                    className="px-3 py-2 text-xs rounded-lg border border-[#CBD5E1] bg-white"
                  >
                    <option value="image">Image</option>
                    <option value="gif">GIF</option>
                    <option value="video">Video</option>
                  </select>
                  <select
                    aria-label="Placement location"
                    value={planLocation}
                    onChange={(e) =>
                      setPlanLocation(
                        e.target.value as 'home_page' | 'while_searching' | 'station_page' | 'other',
                      )
                    }
                    className="px-3 py-2 text-xs rounded-lg border border-[#CBD5E1] bg-white"
                  >
                    <option value="home_page">Home Page</option>
                    <option value="while_searching">While Searching</option>
                    <option value="station_page">Station Page</option>
                    <option value="other">Other</option>
                  </select>
                  <div className="flex gap-2">
                    <input
                      aria-label="Daily price in INR"
                      type="number"
                      required
                      min={1}
                      value={planPrice}
                      onChange={(e) => setPlanPrice(e.target.value)}
                      className="w-24 px-2.5 py-2 text-xs rounded-lg border border-[#CBD5E1] bg-white font-mono"
                    />
                    <button
                      type="submit"
                      className="flex-1 px-3 py-2 rounded-lg bg-[#0B6E4F] text-white text-xs font-semibold"
                    >
                      Add Plan
                    </button>
                  </div>
                </form>

                <div className="divide-y divide-[#E2E8EE] text-xs">
                  {plans.map((p) => (
                    <div key={p.planId} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-[#0F172A]">{p.planName}</p>
                        <p className="text-[#64748B]">
                          {formatStatusLabel(p.location)} · {p.advtFormat.toUpperCase()} ·{' '}
                          <span className="font-mono font-semibold text-[#0F172A]">
                            {formatINR(p.price)}/day
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => togglePlanStatus(p)}
                        className="font-semibold text-[#0B6E4F] hover:underline"
                      >
                        {p.planStatus === 'active' ? 'Retire Plan' : 'Activate Plan'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-bold text-[#0F172A]">CPO Advertisement Campaigns</h2>
                <div className="divide-y divide-[#E2E8EE] text-xs">
                  {ads.map((ad) => (
                    <div key={ad.advtId} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-[#0F172A]">{ad.title}</p>
                        <p className="text-[#64748B]">
                          {ad.cpoName} · {ad.planName} · {formatINR(ad.price)} ·{' '}
                          <span className="font-semibold text-[#0F172A]">
                            {formatStatusLabel(ad.status)}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleAdStatus(ad)}
                        className="font-semibold text-[#0B6E4F] hover:underline"
                      >
                        {ad.status === 'active' ? 'Deactivate' : 'Approve / Activate'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PAYMENTS LEDGER */}
          {section === 'payments' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-bold text-[#0F172A]">Vehicle Purchase Payments</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8EE] text-[#64748B]">
                        <th className="py-2.5 pr-3 font-semibold">Tx ID</th>
                        <th className="py-2.5 px-3 font-semibold">Vehicle</th>
                        <th className="py-2.5 px-3 font-semibold">Buyer → Seller</th>
                        <th className="py-2.5 pl-3 font-semibold text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8EE]">
                      {vehPays.map((p) => (
                        <tr key={p.paymentId}>
                          <td className="py-2.5 pr-3 font-mono">{p.transactionId}</td>
                          <td className="py-2.5 px-3 font-semibold">{p.vehicleTitle}</td>
                          <td className="py-2.5 px-3 text-[#475569]">
                            {p.buyerName} → {p.sellerName}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-semibold">
                            {formatINR(p.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-bold text-[#0F172A]">Advertisement Payments</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8EE] text-[#64748B]">
                        <th className="py-2.5 pr-3 font-semibold">Tx ID</th>
                        <th className="py-2.5 px-3 font-semibold">Campaign</th>
                        <th className="py-2.5 px-3 font-semibold">Operator</th>
                        <th className="py-2.5 pl-3 font-semibold text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8EE]">
                      {adPays.map((p) => (
                        <tr key={p.advtPayId}>
                          <td className="py-2.5 pr-3 font-mono">{p.transactionId}</td>
                          <td className="py-2.5 px-3 font-semibold">{p.advtTitle}</td>
                          <td className="py-2.5 px-3 text-[#475569]">{p.cpoName}</td>
                          <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-semibold">
                            {formatINR(p.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* COMPLAINTS RESOLUTION */}
          {section === 'complaints' && (
            <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-5">
              <h2 className="text-xl font-bold text-[#0F172A]">Customer &amp; CPO Complaints</h2>
              <div className="divide-y divide-[#E2E8EE]">
                {complaints.map((c) => (
                  <div key={c.complaintId} className="py-4 space-y-3">
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A]">{c.subject}</p>
                      <p className="text-xs text-[#64748B]">
                        {c.raisedBy} ({c.raisedByRole}) · Status:{' '}
                        <span className="font-semibold text-[#0B6E4F]">
                          {formatStatusLabel(c.status)}
                        </span>
                      </p>
                      <p className="text-xs text-[#334155] mt-1">{c.description}</p>
                    </div>

                    {c.status === 'resolved' && c.adminResponse ? (
                      <div className="p-3 bg-[#F8FAFB] border border-[#E2E8EE] rounded-lg text-xs">
                        <p className="font-semibold text-[#0F172A]">Resolved Response</p>
                        <p className="text-[#334155] mt-0.5">{c.adminResponse}</p>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          aria-label={`Resolution response for complaint ${c.complaintId}`}
                          type="text"
                          value={responseDrafts[c.complaintId] ?? ''}
                          onChange={(e) =>
                            setResponseDrafts((prev) => ({
                              ...prev,
                              [c.complaintId]: e.target.value,
                            }))
                          }
                          placeholder="Write Admin resolution response..."
                          className="flex-1 px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
                        />
                        <button
                          type="button"
                          onClick={() => handleResolveComplaint(c.complaintId)}
                          className="px-4 py-2 rounded-lg bg-[#0B6E4F] text-white text-xs font-semibold whitespace-nowrap"
                        >
                          Mark Resolved
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* FEEDBACK VIEWER */}
          {section === 'feedback' && (
            <div className="bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-4">
              <h2 className="text-xl font-bold text-[#0F172A]">Platform Feedback Details</h2>
              <div className="divide-y divide-[#E2E8EE] text-xs">
                {feedbacks.map((f) => (
                  <div key={f.feedbackId} className="py-3.5 space-y-1">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-[#0F172A]">
                        {f.authorName} · {f.authorRole}
                      </p>
                      <span className="font-mono font-semibold text-[#0B6E4F]">
                        {f.ratings} / 5
                      </span>
                    </div>
                    <p className="text-[#334155]">{f.comments ?? 'No written comment'}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
