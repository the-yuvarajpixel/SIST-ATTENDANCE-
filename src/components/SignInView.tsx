import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Info,
  Lock,
  Moon,
  Presentation,
  Sun,
} from 'lucide-react';
import type { DataSourceMode, ErpUserRole, LiveAdaptersSummary, SessionUser } from '../core/types';
import { api } from '../lib/api';
import {
  clearRememberedCredentials,
  loadRememberedCredentials,
  saveRememberedCredentials,
} from '../lib/deviceCrypto';
import { AppFooter } from './AppFooter';
import { ErpBrowserSessionHelper } from './ErpBrowserSessionHelper';
import { PasswordInput } from './PasswordInput';

interface SignInViewProps {
  theme: 'light' | 'dark';
  initialMode?: DataSourceMode;
  onToggleTheme: () => void;
  onSignedIn: (user: SessionUser, warning?: string) => void;
  onOpenGuide: () => void;
  onBackToWelcome?: () => void;
  onOpenPresentation?: () => void;
}

const ERP_ROLES: {
  id: ErpUserRole;
  label: string;
  idLabel: string;
  idPlaceholder: string;
  helper: string;
}[] = [
  {
    id: 'student',
    label: 'Student',
    idLabel: 'Register Number',
    idPlaceholder: 'e.g. 42110482',
    helper: 'Current Sathyabama students (UG / PG / PhD)',
  },
  {
    id: 'staff',
    label: 'Staff',
    idLabel: 'Official Email or Staff ID',
    idPlaceholder: 'e.g. faculty@sathyabama.ac.in',
    helper: 'Faculty & staff (official @sathyabama.ac.in email)',
  },
  {
    id: 'new-admission',
    label: 'New Admission',
    idLabel: 'Application Number',
    idPlaceholder: 'e.g. ADM2026041',
    helper: 'Newly admitted applicants & first-year onboarding',
  },
  {
    id: 'parent',
    label: 'Parent',
    idLabel: 'Student Reg. No. / Parent ID',
    idPlaceholder: 'e.g. 42110482',
    helper: 'Parent portal linked to student register number',
  },
];

const PORTAL_ID_REGEX = /^[A-Za-z0-9_-]{4,20}$/;
const STAFF_EMAIL_REGEX = /^[A-Za-z0-9._%+-]{2,64}@[A-Za-z0-9.-]{2,80}\.[A-Za-z]{2,12}$/;

function isValidPortalId(id: string, role: ErpUserRole): boolean {
  if (PORTAL_ID_REGEX.test(id)) return true;
  return role === 'staff' && STAFF_EMAIL_REGEX.test(id);
}

export function SignInView({
  theme,
  initialMode,
  onToggleTheme,
  onSignedIn,
  onOpenGuide,
  onBackToWelcome,
  onOpenPresentation,
}: SignInViewProps) {
  const [mode, setMode] = useState<DataSourceMode>(initialMode ?? 'mock');
  const [erpRole, setErpRole] = useState<ErpUserRole>('student');
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [liveAdapters, setLiveAdapters] = useState<LiveAdaptersSummary | null>(null);
  const [registerNumber, setRegisterNumber] = useState('');
  const [name, setName] = useState('');
  const [erpAuthMethod, setErpAuthMethod] = useState<'token' | 'password'>('token');
  const [erpTokenInput, setErpTokenInput] = useState('');
  const [erpUsername, setErpUsername] = useState('');
  const [erpPassword, setErpPassword] = useState('');
  const [lmsUsername, setLmsUsername] = useState('');
  const [lmsPassword, setLmsPassword] = useState('');
  const [useSamePasswordForLms, setUseSamePasswordForLms] = useState(false);
  const [rememberDeviceId, setRememberDeviceId] = useState(false);
  const [rememberedLoaded, setRememberedLoaded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formErrorCode, setFormErrorCode] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Restore non-sensitive Register Number & role if user opted in (passwords are NEVER stored)
  useEffect(() => {
    let cancelled = false;
    loadRememberedCredentials()
      .then((saved) => {
        if (cancelled || !saved) return;
        setRegisterNumber(saved.registerNumber);
        setErpRole(saved.erpRole);
        setRememberDeviceId(true);
        setRememberedLoaded(true);
      })
      .catch(() => {
        // Ignore decryption failure on rotated device key
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .getHealth(false)
      .then((health) => {
        if (cancelled) return;
        if (health.liveAdapters) setLiveAdapters(health.liveAdapters);
        if (!initialMode && health.mode === 'live') {
          setMode('live');
        }
      })
      .catch(() => {
        // Ignore health probe errors on sign-in screen
      });
    return () => {
      cancelled = true;
    };
  }, [initialMode]);

  const roleMeta = ERP_ROLES.find((r) => r.id === erpRole) ?? ERP_ROLES[0];
  const lmsHost = liveAdapters?.lmsHost ?? 'sathyabama.cognibot.in';
  const erpHost = liveAdapters?.erpHost ?? 'erp.sathyabama.ac.in';
  const erpLoginUrl = `https://${erpHost}/account/login`;
  const lmsLoginUrl = `https://${lmsHost}/login/index.php`;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormErrorCode(null);
    setFieldErrors({});

    const nextFieldErrors: Record<string, string> = {};
    const rawReg = registerNumber.trim();
    const rawLmsUser = lmsUsername.trim();
    const rawErpUser = erpUsername.trim();
    const rawErpToken = erpTokenInput.trim();

    const inferredReg =
      rawReg ||
      (isValidPortalId(rawErpUser, erpRole) ? rawErpUser : '') ||
      (isValidPortalId(rawLmsUser, erpRole) ? rawLmsUser : '');

    const resolvedErpUsername = (rawErpUser || inferredReg).trim();
    const resolvedLmsUsername = (rawLmsUser || inferredReg).trim();
    const effectiveLmsPassword = useSamePasswordForLms && erpAuthMethod === 'password' ? erpPassword : lmsPassword;

    const wantsErpToken = mode === 'live' && erpAuthMethod === 'token' && Boolean(rawErpToken);
    const wantsErpPassword = mode === 'live' && erpAuthMethod === 'password' && Boolean(erpPassword || rawErpUser);
    const wantsLmsAuth = mode === 'live' && Boolean(effectiveLmsPassword || rawLmsUser);

    const allowServerResolvedReg = mode === 'live' && wantsErpToken;
    if ((!inferredReg && !allowServerResolvedReg) || (inferredReg && !isValidPortalId(inferredReg, erpRole))) {
      nextFieldErrors.registerNumber =
        erpRole === 'staff'
          ? 'Enter a valid official email (e.g. faculty@sathyabama.ac.in) or staff ID.'
          : `Enter a valid ${roleMeta.idLabel} (4–20 letters or digits).`;
    }

    if (mode === 'live') {
      if (!wantsErpToken && !wantsErpPassword && !wantsLmsAuth) {
        if (erpAuthMethod === 'token') {
          nextFieldErrors.erpToken =
            'Paste your verified ERP Access-Token from erp.sathyabama.ac.in (or enter Moodle LMS credentials below).';
        } else {
          nextFieldErrors.erpPassword =
            'Enter your College ERP password and/or your Moodle LMS password to sign in.';
        }
      }
      if (wantsErpPassword && !erpPassword) {
        nextFieldErrors.erpPassword = `Enter your ${roleMeta.label} ERP password.`;
      }
      if (wantsLmsAuth && !effectiveLmsPassword) {
        nextFieldErrors.lmsPassword = 'Enter your Moodle LMS password.';
      }
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setFormError('Please fix the highlighted fields.');
      return;
    }

    const erpPassToSend = erpPassword;
    const lmsPassToSend = effectiveLmsPassword;
    setSubmitting(true);

    try {
      const res = await api.login({
        registerNumber: inferredReg || undefined,
        name: name.trim() || undefined,
        mode,
        erpRole,
        erpToken: wantsErpToken ? rawErpToken : undefined,
        erpUsername: wantsErpPassword ? resolvedErpUsername : undefined,
        erpPassword: wantsErpPassword ? erpPassToSend : undefined,
        lmsUsername: wantsLmsAuth ? resolvedLmsUsername : undefined,
        lmsPassword: wantsLmsAuth ? lmsPassToSend : undefined,
      });
      if (rememberDeviceId) {
        // Security: only non-sensitive Register Number and role are remembered — never passwords or tokens.
        await saveRememberedCredentials({
          registerNumber: res.user.registerNumber || inferredReg,
          erpRole,
          mode,
        });
      } else {
        await clearRememberedCredentials();
      }
      setErpPassword('');
      setErpTokenInput('');
      setLmsPassword('');
      onSignedIn(res.user, res.warning);
    } catch (err) {
      const eObj = err as Error & { code?: string; fieldErrors?: Record<string, string> };
      setFormError(eObj.message || 'Sign in failed.');
      setFormErrorCode(eObj.code ?? null);
      if (eObj.fieldErrors) setFieldErrors(eObj.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  async function launchDemoMode() {
    setFormError(null);
    setFormErrorCode(null);
    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await api.login({
        registerNumber: '42110482',
        name: 'Arjun Subramanian',
        mode: 'mock',
        erpRole: 'student',
      });
      onSignedIn(res.user, res.warning);
    } catch (err) {
      const eObj = err as Error;
      setFormError(eObj.message || 'Unable to launch demo preview.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <header className="h-14 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {onBackToWelcome ? (
            <button
              type="button"
              onClick={onBackToWelcome}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Welcome</span>
            </button>
          ) : null}
          <span className="font-display text-xl font-bold tracking-wide text-slate-900 dark:text-slate-50 truncate">
            SIST Student Portal
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onOpenPresentation ? (
            <button
              type="button"
              onClick={onOpenPresentation}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Presentation className="h-3.5 w-3.5" aria-hidden="true" />
              <span>8-Slide Deck</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={onOpenGuide}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-3 py-1.5 text-xs font-medium text-blue-800 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Live Login Guide</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" aria-hidden="true" /> : <Moon className="h-3.5 w-3.5" aria-hidden="true" />}
            <span className="hidden md:inline">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-5 lg:pt-4">
            <div className="inline-flex items-baseline gap-2.5 border-l-4 border-emerald-600 dark:border-emerald-500 pl-3">
              <span className="font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                80%
              </span>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Minimum attendance line · ERP &amp; LMS
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-tight">
              Know where you stand before you skip.
            </h1>

            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Attendance, marks, timetable, courses, and deadlines synced directly from your Sathyabama ERP and Moodle LMS accounts.
            </p>

            <ul className="space-y-2.5 pt-2 text-sm text-slate-700 dark:text-slate-300 border-t border-slate-200 dark:border-slate-800">
              <li>Subject-wise bunk calculator &amp; interactive What-If simulator</li>
              <li>Today&apos;s daily &amp; hour-wise attendance log (Present / Absent / Not Marked)</li>
              <li>10-point SGPA &amp; cumulative CGPA tracker with CAE marks</li>
              <li>Moodle LMS courses, study materials, deadlines &amp; published grades</li>
            </ul>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                <strong className="font-semibold text-slate-700 dark:text-slate-300">
                  Security guarantee:
                </strong>{' '}
                Your ERP and LMS passwords are verified once over HTTPS on the server and never stored in browser storage, cookies, or logs.
              </p>
            </div>
          </div>

          <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
                  Sign in
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Sign in directly with your Sathyabama ERP and Moodle LMS passwords.
                </p>
              </div>
              <Lock className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            </div>

            <div
              role="tablist"
              aria-label="Connection mode"
              className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'mock'}
                onClick={() => {
                  setMode('mock');
                  setFieldErrors({});
                  setFormError(null);
                  setFormErrorCode(null);
                }}
                className={`rounded-md px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'mock'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Sample Data (Mock)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'live'}
                onClick={() => {
                  setMode('live');
                  setFieldErrors({});
                  setFormError(null);
                  setFormErrorCode(null);
                }}
                className={`rounded-md px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'live'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Live ERP + LMS
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              {formError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3.5 py-3 text-xs text-red-800 dark:text-red-300 space-y-2"
                >
                  <p className="leading-relaxed">{formError}</p>
                  {formErrorCode === 'erp_browser_login_required' ? (
                    <div className="pt-1 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setErpAuthMethod('token');
                          setFormError(null);
                          setFormErrorCode(null);
                          setFieldErrors({});
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
                      >
                        Switch to Browser Session Sync
                      </button>
                      <a
                        href={erpLoginUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md bg-red-700 hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500 px-3 py-1.5 text-xs font-medium text-white transition-colors"
                      >
                        Open {erpHost}
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                      <span className="text-[11px] text-red-700/90 dark:text-red-300/90">
                        You can also sign in with Moodle LMS independently below.
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* ERP Account Type Selector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    ERP Account Type
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {roleMeta.helper}
                  </span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="ERP account type"
                  className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1"
                >
                  {ERP_ROLES.map((item) => {
                    const active = erpRole === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setErpRole(item.id);
                          setFieldErrors({});
                        }}
                        className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {mode === 'live' ? (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3.5 py-3 text-xs space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                      {liveAdapters?.lmsConfigured !== false ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <Info className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                      )}
                      <span>Direct Sathyabama ERP &amp; LMS Sign-In</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowHowItWorks((v) => !v)}
                      aria-expanded={showHowItWorks}
                      className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 font-medium hover:underline cursor-pointer"
                    >
                      How sync works
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${showHowItWorks ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  {showHowItWorks ? (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-slate-600 dark:text-slate-400 leading-relaxed">
                      <p>
                        <strong className="text-slate-800 dark:text-slate-200">College ERP ({erpHost}):</strong> Authenticates your {roleMeta.label} account on the server and syncs attendance, timetable, CAE marks, semester results, and profile automatically.
                      </p>
                      <p>
                        <strong className="text-slate-800 dark:text-slate-200">Moodle LMS ({lmsHost}):</strong> Authenticates via official Moodle Web Services and syncs enrolled courses, units, study materials, deadlines, and grades.
                      </p>
                      <button
                        type="button"
                        onClick={onOpenGuide}
                        className="inline-flex items-center gap-1 pt-1 text-blue-700 dark:text-blue-400 font-medium hover:underline cursor-pointer"
                      >
                        Open full step-by-step guide
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="registerNumber"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  {roleMeta.idLabel}
                </label>
                <input
                  id="registerNumber"
                  name="registerNumber"
                  type="text"
                  autoComplete="username"
                  value={registerNumber}
                  onChange={(e) => setRegisterNumber(e.target.value)}
                  placeholder={roleMeta.idPlaceholder}
                  aria-invalid={Boolean(fieldErrors.registerNumber)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
                {fieldErrors.registerNumber ? (
                  <p className="mt-1 text-xs text-red-700 dark:text-red-400">{fieldErrors.registerNumber}</p>
                ) : null}
              </div>

              {mode === 'mock' ? (
                <div>
                  <label
                    htmlFor="studentName"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Display Name (optional)
                  </label>
                  <input
                    id="studentName"
                    maxLength={100}
                    name="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={erpRole === 'staff' ? 'Dr. R. Meenakshi' : 'Arjun Subramanian'}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              ) : (
                <div className="space-y-3.5">
                  {/* 1. College ERP Authentication */}
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          1. College ERP ({erpHost})
                        </span>
                        <span className="ml-2 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {erpAuthMethod === 'token' ? 'Turnstile-Safe Browser Session' : 'Direct Password'}
                        </span>
                      </div>
                      <a
                        href={erpLoginUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline shrink-0"
                      >
                        ERP Website
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                    </div>

                    <div
                      role="tablist"
                      aria-label="College ERP sign-in method"
                      className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 p-1"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={erpAuthMethod === 'token'}
                        onClick={() => {
                          setErpAuthMethod('token');
                          setFieldErrors({});
                          setFormError(null);
                          setFormErrorCode(null);
                        }}
                        className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          erpAuthMethod === 'token'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        Browser Session (Recommended)
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={erpAuthMethod === 'password'}
                        onClick={() => {
                          setErpAuthMethod('password');
                          setFieldErrors({});
                          setFormError(null);
                          setFormErrorCode(null);
                        }}
                        className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          erpAuthMethod === 'password'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        Direct Password
                      </button>
                    </div>

                    {erpAuthMethod === 'token' ? (
                      <ErpBrowserSessionHelper
                        inputId="signInErpToken"
                        erpHost={erpHost}
                        targetPath="/attendance"
                        value={erpTokenInput}
                        onChange={setErpTokenInput}
                        onDetectedRegisterNumber={(detected) => {
                          if (!registerNumber.trim()) setRegisterNumber(detected);
                        }}
                        error={fieldErrors.erpToken}
                      />
                    ) : (
                      <>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Attempts server-side password login for <strong className="text-slate-700 dark:text-slate-300">{roleMeta.label}</strong>. If {erpHost} requires Cloudflare Turnstile verification, switch to <strong>Browser Session</strong> above.
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor="erpUsername"
                              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                            >
                              ERP {roleMeta.idLabel} (optional if same)
                            </label>
                            <input
                              id="erpUsername"
                              name="erpUsername"
                              type="text"
                              autoComplete="username"
                              value={erpUsername}
                              onChange={(e) => setErpUsername(e.target.value)}
                              placeholder={registerNumber.trim() || roleMeta.idPlaceholder}
                              aria-invalid={Boolean(fieldErrors.erpUsername)}
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                            />
                            {fieldErrors.erpUsername ? (
                              <p className="mt-1 text-xs text-red-700 dark:text-red-400">{fieldErrors.erpUsername}</p>
                            ) : null}
                          </div>
                          <div>
                            <label
                              htmlFor="erpPassword"
                              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                            >
                              ERP Password
                            </label>
                            <PasswordInput
                              id="erpPassword"
                              name="erpPassword"
                              autoComplete="current-password"
                              value={erpPassword}
                              onChange={(e) => setErpPassword(e.target.value)}
                              placeholder="Enter College ERP password"
                              toggleLabel="ERP password"
                              aria-invalid={Boolean(fieldErrors.erpPassword)}
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                            />
                            {fieldErrors.erpPassword ? (
                              <p className="mt-1 text-xs text-red-700 dark:text-red-400">{fieldErrors.erpPassword}</p>
                            ) : null}
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* 2. Moodle LMS Direct Password Login */}
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          2. Moodle LMS ({lmsHost})
                        </span>
                        <span className="ml-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          Courses, materials, assignments &amp; grades
                        </span>
                      </div>
                      <a
                        href={lmsLoginUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline"
                      >
                        LMS Website
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={useSamePasswordForLms}
                        onChange={(e) => setUseSamePasswordForLms(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-700 text-emerald-600 focus:ring-emerald-600 cursor-pointer"
                      />
                      <span>Use same password as College ERP</span>
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="lmsUsername"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Moodle Username (optional if same)
                        </label>
                        <input
                          id="lmsUsername"
                          name="lmsUsername"
                          type="text"
                          autoComplete="username"
                          value={lmsUsername}
                          onChange={(e) => setLmsUsername(e.target.value)}
                          placeholder={registerNumber.trim() || 'Reg no. or college email'}
                          aria-invalid={Boolean(fieldErrors.lmsUsername)}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                        {fieldErrors.lmsUsername ? (
                          <p className="mt-1 text-xs text-red-700 dark:text-red-400">{fieldErrors.lmsUsername}</p>
                        ) : null}
                      </div>
                      <div>
                        <label
                          htmlFor="lmsPassword"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Moodle LMS Password
                        </label>
                        <PasswordInput
                          id="lmsPassword"
                          name="lmsPassword"
                          autoComplete="current-password"
                          value={useSamePasswordForLms ? erpPassword : lmsPassword}
                          disabled={useSamePasswordForLms}
                          onChange={(e) => setLmsPassword(e.target.value)}
                          placeholder={useSamePasswordForLms ? 'Using ERP password' : 'Enter Moodle LMS password'}
                          toggleLabel="Moodle password"
                          aria-invalid={Boolean(fieldErrors.lmsPassword)}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:opacity-60"
                        />
                        {fieldErrors.lmsPassword ? (
                          <p className="mt-1 text-xs text-red-700 dark:text-red-400">{fieldErrors.lmsPassword}</p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Remember Register Number only (passwords are NEVER stored in browser storage) */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-3.5 py-3">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    id="rememberDeviceId"
                    type="checkbox"
                    checked={rememberDeviceId}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setRememberDeviceId(checked);
                      if (!checked) {
                        setRememberedLoaded(false);
                        void clearRememberedCredentials();
                      }
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-emerald-600 focus:ring-emerald-600 cursor-pointer"
                  />
                  <span className="space-y-0.5 min-w-0">
                    <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Remember my Register Number on this device
                      {rememberedLoaded ? (
                        <span className="ml-2 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          · Saved on device
                        </span>
                      ) : null}
                    </span>
                    <span className="block text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                      Passwords are never stored in browser storage. Your authenticated session stays active via an encrypted 8-hour HttpOnly cookie.
                    </span>
                  </span>
                </label>
              </div>

              <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {submitting
                    ? mode === 'live'
                      ? 'Authenticating via ERP & LMS...'
                      : 'Signing in...'
                    : mode === 'live'
                      ? 'Sign in with ERP & LMS'
                      : 'Sign in'}
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void launchDemoMode()}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  Demo Mode / Preview with Sample Data
                </button>
              </div>
            </form>
          </section>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
