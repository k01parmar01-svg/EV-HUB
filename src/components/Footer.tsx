// src/components/Footer.tsx
import type { ActiveRoute } from '../types/evhub.ts';

interface FooterProps {
  onNavigate: (route: ActiveRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-white border-t border-[#E2E8EE] mt-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[#E2E8EE]">
          <div className="md:col-span-5 space-y-2.5">
            <p className="font-display text-lg font-bold text-[#0F172A]">EV Hub</p>
            <p className="text-sm text-[#475569] leading-relaxed max-w-md">
              A dedicated electric vehicle marketplace and verified charging-point network built to
              simplify EV ownership across Ahmedabad and Gujarat.
            </p>
          </div>

          <div className="md:col-span-3 space-y-2">
            <p className="text-xs font-semibold text-[#0F172A]">Platform</p>
            <ul className="space-y-1.5 text-sm text-[#475569]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('marketplace')}
                  className="hover:text-[#0B6E4F]"
                >
                  Used EV Marketplace
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('chargers')}
                  className="hover:text-[#0B6E4F]"
                >
                  Charging Point Locator
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('community')}
                  className="hover:text-[#0B6E4F]"
                >
                  Community Feedback
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-1.5 text-sm text-[#475569]">
            <p className="text-xs font-semibold text-[#0F172A]">
              Industry Partner · GarageWale Autotech Pvt. Ltd.
            </p>
            <p>SHOP-414, Rudra Business Park, Mahadevnagar Tekra, Vastral, Ahmedabad - 382418</p>
            <p className="font-mono text-xs text-[#334155]">
              hello@garagewala.co.in · +91 9213503304
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#64748B]">
          <p>© 2026–2027 EV Hub · St. Xavier’s College (Autonomous), Ahmedabad (BCA Sem-V, Group 35)</p>
          <p>Devanshi Koshti · Krish Parmar · Jeet Brahmbhatt</p>
        </div>
      </div>
    </footer>
  );
}
