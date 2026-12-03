import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { AppFooter } from './AppFooter';

interface LiveLoginGuideViewProps {
  /** True when rendered as a standalone pre-login page (before signing in). */
  standalone?: boolean;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onGoToLiveSignIn: () => void;
  onBack?: () => void;
}

type GuideTab = 'erp-login' | 'lms-login' | 'demo-troubleshoot';

const MOODLE_URL = 'https://sathyabama.cognibot.in/login/index.php';
const ERP_URL = 'https://erp.sathyabama.ac.in/account/login';

export function LiveLoginGuideView({
  standalone = false,
  theme = 'light',
  onToggleTheme,
  onGoToLiveSignIn,
  onBack,
}: LiveLoginGuideViewProps) {
  const [activeTab, setActiveTab] = useState<GuideTab>('erp-login');

  const content = (
    <div className="space-y-6">
      {/* Header / Intro Card */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400">
              <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Step-by-Step Live Sign-In Instructions</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Connect Sathyabama College ERP &amp; Moodle LMS
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Sign in directly with your{' '}
              <span className="font-mono text-slate-800 dark:text-slate-200">erp.sathyabama.ac.in</span>{' '}
              (College ERP) and{' '}
              <span className="font-mono text-slate-800 dark:text-slate-200">sathyabama.cognibot.in</span>{' '}
              (Moodle LMS) passwords — no manual token copying required.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onGoToLiveSignIn}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 px-4 py-2.5 text-xs font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Go to Live Sign-In
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Direct Official Portal Links */}
        <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href={ERP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-4 py-3 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                1. Sathyabama College ERP
              </p>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                erp.sathyabama.ac.in/account/login
              </p>
            </div>
            <ExternalLink className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          </a>

          <a
            href={MOODLE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-4 py-3 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                2. Sathyabama Moodle LMS
              </p>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                sathyabama.cognibot.in/login/index.php
              </p>
            </div>
            <ExternalLink className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* Interactive Step-by-Step Guide Tabs */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Step-by-Step Walkthrough
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Choose a portal below to see how password-based live authentication works.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Live sign-in guide sections"
            className="inline-flex flex-wrap gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'erp-login'}
              onClick={() => setActiveTab('erp-login')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'erp-login'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              College ERP Sign-In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'lms-login'}
              onClick={() => setActiveTab('lms-login')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'lms-login'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Moodle LMS Sign-In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'demo-troubleshoot'}
              onClick={() => setActiveTab('demo-troubleshoot')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'demo-troubleshoot'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Demo &amp; Troubleshooting
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {activeTab === 'erp-login' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  Because <span className="font-mono text-slate-800 dark:text-slate-200">erp.sathyabama.ac.in</span> enforces Cloudflare Turnstile verification on its login screen, Browser Session Sync lets you sign in directly on the official ERP site and link your verified session token securely.
                </p>
              </div>
              <ol className="space-y-3">
                {[
                  {
                    title: 'Open erp.sathyabama.ac.in and complete normal login',
                    detail:
                      'Sign in on the official Sathyabama ERP website in your browser and pass the Cloudflare Turnstile verification check.',
                  },
                  {
                    title: 'Copy your verified Access-Token from DevTools Console',
                    detail:
                      "Press F12 → Console on the erp.sathyabama.ac.in tab and run copy(localStorage.getItem('Access-Token')) — or use the 1-Line Auto-Redirect Sync command provided on the Sign-In screen.",
                  },
                  {
                    title: 'Paste into Browser Session Sync on the Sign-In or Sync screen',
                    detail:
                      'Select "Live ERP + LMS" → "Browser Session (Recommended)", paste the copied token (or a DevTools cURL / Authorization header), and click Sign In. Our server validates the token directly against erp.sathyabama.ac.in.',
                  },
                  {
                    title: 'Sync attendance, marks, timetable & results read-only',
                    detail:
                      'Your verified session is stored strictly inside an AES-256-GCM encrypted 8-hour HttpOnly cookie (never in browser localStorage) and pulls live subject-wise & daily attendance, CAE marks, semester CGPA results, and weekly timetable.',
                  },
                ].map((step, idx) => (
                  <li
                    key={step.title}
                    className="flex items-start gap-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-blue-700 dark:bg-blue-600 font-mono text-xs font-semibold text-white">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {step.title}
                      </p>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {step.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}

          {activeTab === 'lms-login' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  Connects <span className="font-mono text-slate-800 dark:text-slate-200">sathyabama.cognibot.in</span> separately via official Moodle Web Services using your LMS username and password.
                </p>
              </div>
              <ol className="space-y-3">
                {[
                  {
                    title: 'Sign in during initial login or inside Sync / Connect LMS',
                    detail:
                      'You can enter your Moodle LMS password on the Sign-In screen alongside ERP (or check "Use same password as College ERP"), or connect it separately later inside Sync or LMS Courses.',
                  },
                  {
                    title: 'Use your Moodle username (Register Number or college email)',
                    detail:
                      'Leave Moodle Username blank if it matches your Register Number, or enter your @sathyabama.ac.in email if your batch logs into Cognibot with email.',
                  },
                  {
                    title: 'Read-only course, material, assignment & grade sync',
                    detail:
                      'Your encrypted LMS session syncs enrolled courses, unit materials (downloaded securely through the server), assignment deadlines, submission statuses, and published grades.',
                  },
                  {
                    title: 'Independent ERP & LMS sessions',
                    detail:
                      'You can disconnect or reconnect Moodle LMS at any time without affecting your College ERP session, and Sign Out clears both sessions completely.',
                  },
                ].map((step, idx) => (
                  <li
                    key={step.title}
                    className="flex items-start gap-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-blue-700 dark:bg-blue-600 font-mono text-xs font-semibold text-white">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {step.title}
                      </p>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {step.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}

          {activeTab === 'demo-troubleshoot' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
                <ShieldCheck className="h-4 w-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  Sample Data (Mock) mode stays strictly isolated from live Sathyabama sessions so you can test every calculator safely.
                </p>
              </div>
              <ol className="space-y-3">
                {[
                  {
                    title: 'Explore all calculators in Sample Data (Mock) mode',
                    detail:
                      'Click "Demo Mode / Preview with Sample Data" on the Sign-In screen to try the 80% attendance simulator, CAE internal tracker, CGPA planner, and LMS workspace without university credentials.',
                  },
                  {
                    title: 'Why Direct Password says Cloudflare/CAPTCHA verification is required',
                    detail:
                      'Sathyabama ERP enforces Cloudflare Turnstile on its login screen, which is bound to erp.sathyabama.ac.in and cannot be bypassed from a backend server. Switch to "Browser Session (Recommended)", sign in on erp.sathyabama.ac.in in your browser, and paste your verified Access-Token (or use Moodle LMS independently).',
                  },
                  {
                    title: 'Session expiry & automatic renewal',
                    detail:
                      'Sessions remain active for 8 hours in an encrypted HttpOnly cookie and renew automatically while you use the dashboard. Clicking Sign Out immediately clears the cookie and per-user server cache.',
                  },
                ].map((step, idx) => (
                  <li
                    key={step.title}
                    className="flex items-start gap-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-blue-700 dark:bg-blue-600 font-mono text-xs font-semibold text-white">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {step.title}
                      </p>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {step.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </div>
      </section>

      {/* What Syncs + Security & Troubleshooting Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* What Syncs Table */}
        <section className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              What Syncs Live
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Each section loads independently — Moodle LMS works even before ERP is connected.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400">
                  <th className="px-5 py-3 font-medium">Dashboard Section</th>
                  <th className="px-5 py-3 font-medium">Moodle LMS Only</th>
                  <th className="px-5 py-3 font-medium">Moodle + College ERP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                <tr>
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                    Courses, Units &amp; Study Materials
                  </td>
                  <td className="px-5 py-3 text-emerald-700 dark:text-emerald-400 font-medium">
                    Live (Moodle)
                  </td>
                  <td className="px-5 py-3 text-emerald-700 dark:text-emerald-400 font-medium">
                    Live (Moodle)
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                    Assignments, Deadlines &amp; Grades
                  </td>
                  <td className="px-5 py-3 text-emerald-700 dark:text-emerald-400 font-medium">
                    Live (Moodle)
                  </td>
                  <td className="px-5 py-3 text-emerald-700 dark:text-emerald-400 font-medium">
                    Live (ERP + LMS merged)
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                    Attendance &amp; Bunk Calculator
                  </td>
                  <td className="px-5 py-3 text-slate-500 dark:text-slate-400">Requires ERP sign-in</td>
                  <td className="px-5 py-3 text-emerald-700 dark:text-emerald-400 font-medium">
                    Live (ERP)
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                    Timetable &amp; Next Class
                  </td>
                  <td className="px-5 py-3 text-slate-500 dark:text-slate-400">Requires ERP sign-in</td>
                  <td className="px-5 py-3 text-emerald-700 dark:text-emerald-400 font-medium">
                    Live (ERP)
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                    CAE Marks, Results &amp; CGPA
                  </td>
                  <td className="px-5 py-3 text-slate-500 dark:text-slate-400">Requires ERP sign-in</td>
                  <td className="px-5 py-3 text-emerald-700 dark:text-emerald-400 font-medium">
                    Live (ERP)
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Security & Troubleshooting Card */}
        <section className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Security &amp; Troubleshooting
            </h3>
          </div>

          <dl className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            <div className="py-3 space-y-1">
              <dt className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                Are my ERP or LMS passwords stored?
              </dt>
              <dd className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Never. Passwords are transmitted once over HTTPS to Sathyabama ERP or Moodle LMS to authenticate your session and are immediately discarded. They are never saved in browser storage, cookies, databases, or logs, and are never shared with AI services.
              </dd>
            </div>

            <div className="py-3 space-y-1">
              <dt className="font-semibold text-slate-900 dark:text-slate-100">
                Moodle says “invalidlogin”
              </dt>
              <dd className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Some batches log in to Moodle with their college email instead of their Register Number. Try entering your full <span className="font-mono">@sathyabama.ac.in</span> email in the Moodle Username field.
              </dd>
            </div>

            <div className="py-3 space-y-1">
              <dt className="font-semibold text-slate-900 dark:text-slate-100">
                ERP session expired (HTTP 401)
              </dt>
              <dd className="text-slate-600 dark:text-slate-400 leading-relaxed">
                College ERP sessions expire periodically for security. Click <strong>Reconnect ERP Session</strong> in Attendance or open <strong>Sync ERP &amp; LMS</strong> and re-enter your ERP password to refresh your session.
              </dd>
            </div>

            <div className="pt-3 space-y-1">
              <dt className="font-semibold text-slate-900 dark:text-slate-100">
                Want to preview first without credentials?
              </dt>
              <dd className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Click <strong>Demo Mode / Preview with Sample Data</strong> on the Sign-In screen to explore all calculators immediately.
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );

  if (!standalone) {
    return content;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Sign In
            </button>
          ) : null}
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-50 truncate">
            SIST Student Portal
          </span>
        </div>

        {onToggleTheme ? (
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" aria-hidden="true" /> : <Moon className="h-3.5 w-3.5" aria-hidden="true" />}
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        ) : null}
      </header>

      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="mx-auto max-w-5xl">{content}</div>
      </main>
      <AppFooter />
    </div>
  );
}
