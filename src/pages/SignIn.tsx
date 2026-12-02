import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { SessionUser } from '../core/types';
import { api } from '../lib/api';

interface SignInPageProps {
  onSuccess: (user: SessionUser) => void;
  onNavigateWelcome: () => void;
  onNavigatePublicTool?: (tool: 'attendance-calculator' | 'cgpa-calculator' | 'grade-points') => void;
  initialMode?: 'live' | 'demo';
}

export function SignIn({
  onSuccess,
  onNavigateWelcome,
  onNavigatePublicTool,
  initialMode = 'demo',
}: SignInPageProps) {
  const [authMode, setAuthMode] = useState<'demo' | 'live'>(initialMode);
  const [registerNumber, setRegisterNumber] = useState(initialMode === 'demo' ? '42110482' : '');
  const [password, setPassword] = useState('');
  const [erpToken, setErpToken] = useState('');
  const [useTokenFallback, setUseTokenFallback] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setLoading(true);

    try {
      const response = await api.loginErp({
        registerNumber: registerNumber.trim(),
        password: authMode === 'live' && !useTokenFallback ? password : '',
        erpToken: authMode === 'live' && useTokenFallback ? erpToken.trim() : undefined,
        mode: authMode === 'live' ? 'live' : 'demo',
        keepSignedIn,
      });

      if (!response.authenticated || !response.user) {
        setError('ERP authentication could not confirm your student identity. Please try again.');
        return;
      }

      onSuccess(response.user);
    } catch (err) {
      const eObj = err as Error & { fieldErrors?: Record<string, string> };
      setError(eObj.message || 'Sign-in failed. Verify your register number and credentials.');
      if (eObj.fieldErrors) setFieldErrors(eObj.fieldErrors);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={onNavigateWelcome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Welcome
          </button>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            SIST Student Portal
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-3xl leading-none tracking-wide text-slate-900">
                ERP Student Sign In
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Authorized Sathyabama ERP session · 8-hour encrypted cookie
              </p>
            </div>
          </div>

          {/* Explicit Live vs Demo selector */}
          <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode('demo');
                setError(null);
                setFieldErrors({});
                if (!registerNumber) setRegisterNumber('42110482');
              }}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                authMode === 'demo'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Demo Mode (Instant)
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('live');
                setError(null);
                setFieldErrors({});
              }}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                authMode === 'live'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Live ERP Server
            </button>
          </div>

          {authMode === 'demo' ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-900">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
              <p className="leading-relaxed">
                <strong>Explicit Demo Mode:</strong> Loads realistic Sathyabama attendance, CAE marks, semester results, timetable, and LMS study materials locally without requiring live university ERP credentials.
              </p>
            </div>
          ) : (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
              <p className="leading-relaxed">
                Authenticates through our server backend to{' '}
                <span className="font-mono font-semibold text-slate-900">erp.sathyabama.ac.in</span>. Passwords are never saved to browser storage, cookies, or databases.
              </p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="erp-reg-input" className="block text-xs font-semibold text-slate-700">
                Register Number
              </label>
              <input
                id="erp-reg-input"
                type="text"
                autoComplete="username"
                value={registerNumber}
                onChange={(e) => setRegisterNumber(e.target.value)}
                placeholder="e.g. 42110482"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                required={authMode === 'demo' || !useTokenFallback}
              />
              {fieldErrors.registerNumber && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.registerNumber}</p>
              )}
            </div>

            {authMode === 'live' && !useTokenFallback && (
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="erp-pwd-input" className="block text-xs font-semibold text-slate-700">
                    ERP Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setUseTokenFallback(true)}
                    className="text-[11px] font-medium text-teal-700 hover:underline"
                  >
                    Use Access-Token instead
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <input
                    id="erp-pwd-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your Sathyabama ERP password"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.password}</p>
                )}
              </div>
            )}

            {authMode === 'live' && useTokenFallback && (
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="erp-token-input" className="block text-xs font-semibold text-slate-700">
                    ERP Access-Token
                  </label>
                  <button
                    type="button"
                    onClick={() => setUseTokenFallback(false)}
                    className="text-[11px] font-medium text-teal-700 hover:underline"
                  >
                    Use Password instead
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="erp-token-input"
                    type="password"
                    value={erpToken}
                    onChange={(e) => setErpToken(e.target.value)}
                    placeholder="Paste verified ERP Access-Token"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3.5 font-mono text-xs text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                    required
                  />
                </div>
                {fieldErrors.erpToken && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.erpToken}</p>
                )}
              </div>
            )}

            <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={keepSignedIn}
                onChange={(e) => setKeepSignedIn(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <span>
                <strong className="font-semibold text-slate-800">Keep me signed in</strong> — enables renewable 8-hour HttpOnly session refresh without saving your university password.
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying ERP Session...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  {authMode === 'demo' ? 'Launch Demo Dashboard' : 'Sign In to SIST Portal'}
                </>
              )}
            </button>
          </form>

          {onNavigatePublicTool && (
            <div className="mt-6 border-t border-slate-100 pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Public Tools (No Sign-In Needed)
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigatePublicTool('attendance-calculator')}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  80% Attendance Calculator
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePublicTool('cgpa-calculator')}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  CGPA Calculator
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePublicTool('grade-points')}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Grade Points Scale
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-500">
          Independent student utility — not officially affiliated with Sathyabama Institute of Science and Technology.
        </p>
      </div>
    </div>
  );
}

export default SignIn;
