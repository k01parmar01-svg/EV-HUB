// src/App.tsx
import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { apiRequest, getSessionToken, setSessionToken } from './lib/api.ts';
import { auth, logOutFirebase } from './lib/firebase.ts';
import type {
  ActiveRoute,
  Advertisement,
  AuthUser,
  ChargingPoint,
  FeedbackEntry,
  PlatformStats,
  VehicleListing,
} from './types/evhub.ts';
import { Header } from './components/Header.tsx';
import { HomeView } from './components/HomeView.tsx';
import { MarketplaceView } from './components/MarketplaceView.tsx';
import { ChargingPointsView } from './components/ChargingPointsView.tsx';
import { CommunityView } from './components/CommunityView.tsx';
import { Footer } from './components/Footer.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { MemberPortal } from './components/MemberPortal.tsx';
import { CpoPortal } from './components/CpoPortal.tsx';
import { AdminPortal } from './components/AdminPortal.tsx';

const DEFAULT_STATS: PlatformStats = {
  approvedVehicles: 0,
  verifiedStations: 0,
  activeOperators: 0,
  activeMembers: 0,
  avgRating: 5.0,
  feedbackCount: 0,
};

export default function App() {
  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('home');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [stats, setStats] = useState<PlatformStats>(DEFAULT_STATS);
  const [vehicles, setVehicles] = useState<VehicleListing[]>([]);
  const [chargingPoints, setChargingPoints] = useState<ChargingPoint[]>([]);
  const [advertisements, setAdvertisements] = useState<Advertisement[]>([]);
  const [feedback, setFeedback] = useState<FeedbackEntry[]>([]);
  const [wishlistIds, setWishlistIds] = useState<Set<number>>(new Set());
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleListing | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadPublicData = useCallback(async () => {
    try {
      setLoadError(null);
      const [statsRes, vehRes, cpRes, adRes, fbRes] = await Promise.all([
        apiRequest<PlatformStats>('/api/stats'),
        apiRequest<{ vehicles: VehicleListing[] }>('/api/vehicles'),
        apiRequest<{ chargingPoints: ChargingPoint[] }>('/api/charging-points'),
        apiRequest<{ advertisements: Advertisement[] }>('/api/advertisements'),
        apiRequest<{ feedback: FeedbackEntry[] }>('/api/feedback'),
      ]);
      setStats(statsRes);
      setVehicles(vehRes.vehicles);
      setChargingPoints(cpRes.chargingPoints);
      setAdvertisements(adRes.advertisements);
      setFeedback(fbRes.feedback);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to reach EV Hub servers right now.',
      );
    }
  }, []);

  const loadWishlist = useCallback(async (u: AuthUser | null) => {
    if (!u || u.role === 'cpo') {
      setWishlistIds(new Set());
      return;
    }
    try {
      const res = await apiRequest<{ wishlist: Array<{ vehicleId: number }> }>('/api/wishlist', {
        requireToken: true,
      });
      setWishlistIds(new Set(res.wishlist.map((item) => item.vehicleId)));
    } catch {
      setWishlistIds(new Set());
    }
  }, []);

  useEffect(() => {
    loadPublicData();
  }, [loadPublicData]);

  // Listen for Firebase Google Sign-In sessions
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && !getSessionToken()) {
        try {
          const me = await apiRequest<{ user: AuthUser }>('/api/auth/me', { requireToken: true });
          setUser(me.user);
          await loadWishlist(me.user);
          await loadPublicData();
        } catch {
          // Ignore if user not linked yet
        }
      }
    });
    return () => unsubscribe();
  }, [loadPublicData, loadWishlist]);

  const handleAuthenticated = async (authedUser: AuthUser) => {
    setUser(authedUser);
    await loadWishlist(authedUser);
    await loadPublicData();
    setActiveRoute('portal');
  };

  const handleSignOut = async () => {
    setSessionToken(null);
    await logOutFirebase().catch(() => {});
    setUser(null);
    setWishlistIds(new Set());
    setActiveRoute('home');
    await loadPublicData();
  };

  const handleToggleWishlist = async (vehicleId: number) => {
    if (!user || user.role === 'cpo') return;
    const isSaved = wishlistIds.has(vehicleId);
    try {
      if (isSaved) {
        await apiRequest(`/api/wishlist/${vehicleId}`, {
          method: 'DELETE',
          requireToken: true,
        });
        setWishlistIds((prev) => {
          const next = new Set(prev);
          next.delete(vehicleId);
          return next;
        });
      } else {
        await apiRequest(`/api/wishlist/${vehicleId}`, {
          method: 'POST',
          requireToken: true,
        });
        setWishlistIds((prev) => new Set(prev).add(vehicleId));
      }
    } catch {
      // Non-fatal toggle error
    }
  };

  const handleSelectVehicleFromAnywhere = (ev: VehicleListing) => {
    setSelectedVehicle(ev);
    setActiveRoute('marketplace');
  };

  const handleNavigate = (route: ActiveRoute) => {
    setActiveRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFB] text-[#0F172A]">
      <Header
        activeRoute={activeRoute}
        onNavigate={handleNavigate}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
      />

      {loadError && (
        <div
          role="alert"
          className="max-w-[1280px] mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4"
        >
          <div className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B] flex items-center justify-between gap-4">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={loadPublicData}
              className="underline font-semibold whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeRoute === 'home' && (
          <HomeView
            stats={stats}
            vehicles={vehicles}
            chargingPoints={chargingPoints}
            advertisements={advertisements}
            onNavigate={handleNavigate}
            onSelectVehicle={handleSelectVehicleFromAnywhere}
            onOpenAuth={() => setAuthModalOpen(true)}
            isSignedIn={Boolean(user)}
          />
        )}

        {activeRoute === 'marketplace' && (
          <MarketplaceView
            vehicles={vehicles}
            advertisements={advertisements}
            user={user}
            wishlistIds={wishlistIds}
            selectedVehicle={selectedVehicle}
            onSelectVehicle={setSelectedVehicle}
            onToggleWishlist={handleToggleWishlist}
            onPurchaseComplete={async () => {
              setSelectedVehicle(null);
              await loadPublicData();
            }}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {activeRoute === 'chargers' && (
          <ChargingPointsView
            chargingPoints={chargingPoints}
            advertisements={advertisements}
          />
        )}

        {activeRoute === 'community' && (
          <CommunityView
            feedback={feedback}
            user={user}
            onRefresh={loadPublicData}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {activeRoute === 'portal' && user && user.role === 'member' && (
          <MemberPortal
            user={user}
            allApprovedVehicles={vehicles}
            wishlistIds={wishlistIds}
            onToggleWishlist={handleToggleWishlist}
            onSelectVehicle={handleSelectVehicleFromAnywhere}
            onUserUpdated={setUser}
            onRefreshPublic={loadPublicData}
            onSignOut={handleSignOut}
          />
        )}

        {activeRoute === 'portal' && user && user.role === 'cpo' && (
          <CpoPortal
            user={user}
            onUserUpdated={setUser}
            onRefreshPublic={loadPublicData}
            onSignOut={handleSignOut}
          />
        )}

        {activeRoute === 'portal' && user && user.role === 'admin' && (
          <AdminPortal
            user={user}
            onRefreshPublic={loadPublicData}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      <Footer onNavigate={handleNavigate} />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
