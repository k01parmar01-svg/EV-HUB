// src/components/AuthModal.tsx
// Covers DFD 1.0 Registration (Member / CPO), DFD 4.3.1 Login, Forgot Password, Admin Claim/Login, and Google Sign-In
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { apiRequest, setSessionToken } from '../lib/api.ts';
import { signInWithGoogle } from '../lib/firebase.ts';
import type { AuthUser } from '../types/evhub.ts';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

type AuthTab = 'login' | 'register' | 'recover' | 'admin';

const SECURITY_QUESTIONS = [
  'Which city were you born in?',
  'What was your first school name?',
  'What is your favorite EV brand?',
  'What is your mother’s maiden name?',
];

export function AuthModal({ isOpen, onClose, onAuthenticated }: AuthModalProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Login state
  const [loginRole, setLoginRole] = useState<'member' | 'cpo'>('member');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register state
  const [regRole, setRegRole] = useState<'member' | 'cpo'>('member');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('+91');
  const [regPassword, setRegPassword] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regCity, setRegCity] = useState('Ahmedabad');
  const [regState, setRegState] = useState('Gujarat');
  const [regPincode, setRegPincode] = useState('380009');
  const [regQuestion, setRegQuestion] = useState(SECURITY_QUESTIONS[0]);
  const [regAnswer, setRegAnswer] = useState('');
  const [regIdType, setRegIdType] = useState<'aadhaar' | 'pan'>('pan');
  const [regIdNum, setRegIdNum] = useState('');
  const [regIdDoc, setRegIdDoc] = useState('/docs/cpo/id-proof.pdf');

  // Forgot password state
  const [recRole, setRecRole] = useState<'member' | 'cpo'>('member');
  const [recEmail, setRecEmail] = useState('');
  const [recQuestion, setRecQuestion] = useState<string | null>(null);
  const [recAnswer, setRecAnswer] = useState('');
  const [recNewPassword, setRecNewPassword] = useState('');

  // Admin state
  const [adminStatus, setAdminStatus] = useState<{
    envConfigured: boolean;
    adminClaimed: boolean;
  } | null>(null);
  const [adminName, setAdminName] = useState('EV Hub Administrator');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setNotice(null);
    apiRequest<{ envConfigured: boolean; adminClaimed: boolean }>('/api/auth/admin/status')
      .then((res) => setAdminStatus(res))
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
      setSessionToken(null); // Use fresh Firebase ID token
      const me = await apiRequest<{ user: AuthUser }>('/api/auth/me', { requireToken: true });
      onAuthenticated(me.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
          accountType: loginRole,
        }),
      });
      setSessionToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const endpoint =
        regRole === 'cpo' ? '/api/auth/register/cpo' : '/api/auth/register/member';
      const body =
        regRole === 'cpo'
          ? {
              ownerName: regName,
              email: regEmail,
              phoneNo: regPhone,
              password: regPassword,
              address: regAddress,
              city: regCity,
              state: regState,
              pincode: regPincode,
              idProofType: regIdType,
              idProofNum: regIdNum,
              idProofDoc: regIdDoc,
              securityQuestion: regQuestion,
              securityAnswer: regAnswer,
            }
          : {
              fullName: regName,
              email: regEmail,
              phoneNo: regPhone,
              password: regPassword,
              address: regAddress,
              city: regCity,
              state: regState,
              pincode: regPincode,
              securityQuestion: regQuestion,
              securityAnswer: regAnswer,
            };

      const res = await apiRequest<{ token: string; user: AuthUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setSessionToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleLookupQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ securityQuestion: string }>(
        '/api/auth/forgot-password/lookup',
        {
          method: 'POST',
          body: JSON.stringify({ email: recEmail, accountType: recRole }),
        },
      );
      setRecQuestion(res.securityQuestion);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account lookup failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/forgot-password/reset', {
        method: 'POST',
        body: JSON.stringify({
          email: recEmail,
          accountType: recRole,
          securityAnswer: recAnswer,
          newPassword: recNewPassword,
        }),
      });
      setNotice(res.message);
      setRecQuestion(null);
      setRecAnswer('');
      setRecNewPassword('');
      setTab('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const needsClaim = adminStatus && !adminStatus.envConfigured && !adminStatus.adminClaimed;
      const endpoint = needsClaim ? '/api/auth/admin/claim' : '/api/auth/admin/login';
      const payload = needsClaim
        ? { fullName: adminName, email: adminEmail, password: adminPassword }
        : { email: adminEmail, password: adminPassword };

      const res = await apiRequest<{ token: string; user: AuthUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSessionToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const needsAdminClaim = adminStatus && !adminStatus.envConfigured && !adminStatus.adminClaimed;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
    >
      <div className="bg-white border border-[#E2E8EE] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8EE]">
          <h2 id="auth-modal-title" className="text-lg font-bold text-[#0F172A]">
            EV Hub Account Access
          </h2>
          <button
            type="button"
            aria-label="Close sign in dialog"
            onClick={onClose}
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#475569] hover:bg-[#F1F4F6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-4 gap-1 p-1 bg-[#F1F4F6] rounded-lg">
            {(
              [
                ['login', 'Sign In'],
                ['register', 'Register'],
                ['recover', 'Recover'],
                ['admin', 'Admin'],
              ] as Array<[AuthTab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key);
                  setError(null);
                  setNotice(null);
                }}
                className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  tab === key
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]"
            >
              {error}
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46]">
              {notice}
            </div>
          )}

          {/* LOGIN TAB */}
          {tab === 'login' && (
            <div className="space-y-4">
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleLogin}
                className="w-full py-2.5 px-4 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFB] text-sm font-semibold text-[#0F172A] transition-colors min-h-[44px]"
              >
                Continue with Google
              </button>

              <div className="flex items-center gap-3 text-xs text-[#64748B]">
                <span className="h-px flex-1 bg-[#E2E8EE]" />
                <span>or sign in with email</span>
                <span className="h-px flex-1 bg-[#E2E8EE]" />
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F4F6] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setLoginRole('member')}
                    className={`py-1.5 text-xs font-semibold rounded-md ${
                      loginRole === 'member' ? 'bg-white text-[#0F172A]' : 'text-[#475569]'
                    }`}
                  >
                    Member Account
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoginRole('cpo')}
                    className={`py-1.5 text-xs font-semibold rounded-md ${
                      loginRole === 'cpo' ? 'bg-white text-[#0F172A]' : 'text-[#475569]'
                    }`}
                  >
                    Charging Operator (CPO)
                  </button>
                </div>

                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-[#334155] mb-1">
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder={loginRole === 'cpo' ? 'vikram@voltgrid.in' : 'aarav.patel@evhub.in'}
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A]"
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-medium text-[#334155] mb-1">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-sm font-semibold transition-colors min-h-[44px] disabled:opacity-60"
                >
                  {busy ? 'Signing In...' : `Sign In as ${loginRole === 'cpo' ? 'CPO' : 'Member'}`}
                </button>
              </form>

              <p className="text-xs text-[#64748B] leading-relaxed">
                Seeded demo accounts (password <span className="font-mono">EvHub@2026</span>):
                Member <span className="font-mono">aarav.patel@evhub.in</span> · CPO{' '}
                <span className="font-mono">vikram@voltgrid.in</span>
              </p>
            </div>
          )}

          {/* REGISTER TAB */}
          {tab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F4F6] rounded-lg">
                <button
                  type="button"
                  onClick={() => setRegRole('member')}
                  className={`py-1.5 text-xs font-semibold rounded-md ${
                    regRole === 'member' ? 'bg-white text-[#0F172A]' : 'text-[#475569]'
                  }`}
                >
                  Register as Member
                </button>
                <button
                  type="button"
                  onClick={() => setRegRole('cpo')}
                  className={`py-1.5 text-xs font-semibold rounded-md ${
                    regRole === 'cpo' ? 'bg-white text-[#0F172A]' : 'text-[#475569]'
                  }`}
                >
                  Register as CPO
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-medium text-[#334155] mb-1">
                    {regRole === 'cpo' ? 'Operator / Owner Name' : 'Full Name'}
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Devanshi Koshti"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                  />
                </div>
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-medium text-[#334155] mb-1">
                    Mobile Number
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+919825012345"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-email" className="block text-xs font-medium text-[#334155] mb-1">
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                  />
                </div>
                <div>
                  <label htmlFor="reg-pass" className="block text-xs font-medium text-[#334155] mb-1">
                    Password (min 6 chars)
                  </label>
                  <input
                    id="reg-pass"
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-address" className="block text-xs font-medium text-[#334155] mb-1">
                  Complete Address
                </label>
                <input
                  id="reg-address"
                  type="text"
                  required
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  placeholder="Navrangpura, Ahmedabad"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="reg-city" className="block text-xs font-medium text-[#334155] mb-1">
                    City
                  </label>
                  <input
                    id="reg-city"
                    type="text"
                    required
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                  />
                </div>
                <div>
                  <label htmlFor="reg-state" className="block text-xs font-medium text-[#334155] mb-1">
                    State
                  </label>
                  <input
                    id="reg-state"
                    type="text"
                    required
                    value={regState}
                    onChange={(e) => setRegState(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                  />
                </div>
                <div>
                  <label htmlFor="reg-pin" className="block text-xs font-medium text-[#334155] mb-1">
                    Pincode
                  </label>
                  <input
                    id="reg-pin"
                    type="text"
                    required
                    maxLength={6}
                    value={regPincode}
                    onChange={(e) => setRegPincode(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] font-mono"
                  />
                </div>
              </div>

              {regRole === 'cpo' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label htmlFor="reg-id-type" className="block text-xs font-medium text-[#334155] mb-1">
                      ID Proof Type
                    </label>
                    <select
                      id="reg-id-type"
                      value={regIdType}
                      onChange={(e) => setRegIdType(e.target.value as 'aadhaar' | 'pan')}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                    >
                      <option value="pan">PAN</option>
                      <option value="aadhaar">Aadhaar</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reg-id-num" className="block text-xs font-medium text-[#334155] mb-1">
                      ID Number
                    </label>
                    <input
                      id="reg-id-num"
                      type="text"
                      required
                      value={regIdNum}
                      onChange={(e) => setRegIdNum(e.target.value)}
                      placeholder={regIdType === 'pan' ? 'ABCDE1234F' : '123456789012'}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-id-doc" className="block text-xs font-medium text-[#334155] mb-1">
                      Document Ref
                    </label>
                    <input
                      id="reg-id-doc"
                      type="text"
                      required
                      value={regIdDoc}
                      onChange={(e) => setRegIdDoc(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label htmlFor="reg-q" className="block text-xs font-medium text-[#334155] mb-1">
                    Security Question
                  </label>
                  <select
                    id="reg-q"
                    value={regQuestion}
                    onChange={(e) => setRegQuestion(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1] bg-white"
                  >
                    {SECURITY_QUESTIONS.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="reg-a" className="block text-xs font-medium text-[#334155] mb-1">
                    Security Answer
                  </label>
                  <input
                    id="reg-a"
                    type="text"
                    required
                    value={regAnswer}
                    onChange={(e) => setRegAnswer(e.target.value)}
                    placeholder="Used for recovery"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-sm font-semibold transition-colors min-h-[44px] disabled:opacity-60"
              >
                {busy
                  ? 'Creating Account...'
                  : `Create ${regRole === 'cpo' ? 'CPO Operator' : 'Member'} Account`}
              </button>
            </form>
          )}

          {/* RECOVER PASSWORD TAB (DFD 4.3.1 — 2.2) */}
          {tab === 'recover' && (
            <div className="space-y-4">
              {!recQuestion ? (
                <form onSubmit={handleLookupQuestion} className="space-y-3">
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F4F6] rounded-lg">
                    <button
                      type="button"
                      onClick={() => setRecRole('member')}
                      className={`py-1.5 text-xs font-semibold rounded-md ${
                        recRole === 'member' ? 'bg-white text-[#0F172A]' : 'text-[#475569]'
                      }`}
                    >
                      Member
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecRole('cpo')}
                      className={`py-1.5 text-xs font-semibold rounded-md ${
                        recRole === 'cpo' ? 'bg-white text-[#0F172A]' : 'text-[#475569]'
                      }`}
                    >
                      CPO
                    </button>
                  </div>
                  <div>
                    <label htmlFor="rec-email" className="block text-xs font-medium text-[#334155] mb-1">
                      Registered Email
                    </label>
                    <input
                      id="rec-email"
                      type="email"
                      required
                      value={recEmail}
                      onChange={(e) => setRecEmail(e.target.value)}
                      placeholder="aarav.patel@evhub.in"
                      className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-sm font-semibold min-h-[44px]"
                  >
                    {busy ? 'Checking...' : 'Find Security Question'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-3">
                  <div className="p-3 rounded-lg bg-[#F8FAFB] border border-[#E2E8EE]">
                    <p className="text-xs text-[#64748B]">Security Question for {recEmail}</p>
                    <p className="text-sm font-semibold text-[#0F172A] mt-0.5">{recQuestion}</p>
                  </div>
                  <div>
                    <label htmlFor="rec-ans" className="block text-xs font-medium text-[#334155] mb-1">
                      Your Answer
                    </label>
                    <input
                      id="rec-ans"
                      type="text"
                      required
                      value={recAnswer}
                      onChange={(e) => setRecAnswer(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                  <div>
                    <label htmlFor="rec-new-pass" className="block text-xs font-medium text-[#334155] mb-1">
                      New Password
                    </label>
                    <input
                      id="rec-new-pass"
                      type="password"
                      required
                      minLength={6}
                      value={recNewPassword}
                      onChange={(e) => setRecNewPassword(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setRecQuestion(null)}
                      className="px-4 py-2.5 rounded-lg border border-[#CBD5E1] text-sm font-medium text-[#334155]"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="flex-1 py-2.5 px-4 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-sm font-semibold min-h-[44px]"
                    >
                      {busy ? 'Resetting...' : 'Reset Password'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* ADMIN TAB */}
          {tab === 'admin' && (
            <div className="space-y-4">
              <p className="text-xs text-[#475569] leading-relaxed">
                {needsAdminClaim
                  ? 'First-run Admin setup: create the EV Hub Administrator credentials below to unlock vehicle approvals, CPO verification, ad plans, and complaint resolution.'
                  : 'Sign in with your EV Hub Administrator credentials or Google owner account.'}
              </p>

              <form onSubmit={handleAdminSubmit} className="space-y-3">
                {needsAdminClaim && (
                  <div>
                    <label htmlFor="admin-name" className="block text-xs font-medium text-[#334155] mb-1">
                      Administrator Name
                    </label>
                    <input
                      id="admin-name"
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                )}

                {(!adminStatus?.envConfigured || needsAdminClaim) && (
                  <div>
                    <label htmlFor="admin-email" className="block text-xs font-medium text-[#334155] mb-1">
                      Admin Email
                    </label>
                    <input
                      id="admin-email"
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@evhub.in"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="admin-pass" className="block text-xs font-medium text-[#334155] mb-1">
                    {needsAdminClaim ? 'Choose Admin Password (min 6 chars)' : 'Admin Password / Passcode'}
                  </label>
                  <input
                    id="admin-pass"
                    type="password"
                    required
                    minLength={6}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-semibold transition-colors min-h-[44px]"
                >
                  {busy
                    ? 'Verifying...'
                    : needsAdminClaim
                      ? 'Claim Admin Access'
                      : 'Sign In to Admin Console'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
