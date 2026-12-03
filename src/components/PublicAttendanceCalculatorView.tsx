import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  LogIn,
  MinusCircle,
  PlusCircle,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  calculateAttendance,
  calculateSimulatedAttendance,
} from '../core/attendanceCalculator';
import { AttendanceRing } from './AttendanceRing';
import { PWAInstallButton } from './PWAInstallButton';

interface PublicAttendanceCalculatorViewProps {
  isAuthenticated?: boolean;
  onNavigateLogin?: () => void;
  onNavigateWelcome?: () => void;
  onNavigateCgpa?: () => void;
  onNavigateGradePoints?: () => void;
  onNavigateInstall?: () => void;
}

const VALIDATION_EXAMPLES = [
  { attended: 60, total: 70, note: 'Safe (>83%)' },
  { attended: 80, total: 100, note: 'Borderline (80%–83%)' },
  { attended: 83, total: 100, note: 'Borderline upper boundary' },
  { attended: 60, total: 80, note: 'Shortage (<80%)' },
  { attended: 0, total: 0, note: 'No classes conducted' },
];

export function PublicAttendanceCalculatorView({
  isAuthenticated = false,
  onNavigateLogin,
  onNavigateWelcome,
  onNavigateCgpa,
  onNavigateGradePoints,
  onNavigateInstall,
}: PublicAttendanceCalculatorViewProps) {
  const [attendedStr, setAttendedStr] = useState('60');
  const [totalStr, setTotalStr] = useState('70');
  const [simPresent, setSimPresent] = useState(0);
  const [simAbsent, setSimAbsent] = useState(0);

  const parsed = useMemo(() => {
    const rawTotal = totalStr.trim() === '' ? 0 : Number(totalStr);
    const rawAttended = attendedStr.trim() === '' ? 0 : Number(attendedStr);
    const totalValid = Number.isInteger(rawTotal) && rawTotal >= 0 && rawTotal <= 2000;
    const attendedValid = Number.isInteger(rawAttended) && rawAttended >= 0 && rawAttended <= 2000;

    if (!totalValid || !attendedValid) {
      return {
        error: 'Enter whole numbers (0 or greater) for attended and total marked hours.',
        attended: 0,
        total: 0,
      };
    }
    if (rawAttended > rawTotal) {
      return {
        error: 'Attended hours cannot exceed total marked hours.',
        attended: rawAttended,
        total: rawTotal,
      };
    }
    return { error: null, attended: rawAttended, total: rawTotal };
  }, [attendedStr, totalStr]);

  const actual = useMemo(
    () => calculateAttendance(parsed.attended, parsed.total, 80),
    [parsed.attended, parsed.total]
  );

  const isSimulating = simPresent > 0 || simAbsent > 0;
  const simulated = useMemo(
    () =>
      calculateSimulatedAttendance(parsed.attended, parsed.total, simPresent, simAbsent, 80),
    [parsed.attended, parsed.total, simPresent, simAbsent]
  );

  const bandStyles = {
    green: {
      badge: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      accent: 'text-emerald-700',
      bar: 'bg-emerald-500',
    },
    amber: {
      badge: 'border-amber-200 bg-amber-50 text-amber-800',
      accent: 'text-amber-700',
      bar: 'bg-amber-500',
    },
    red: {
      badge: 'border-rose-200 bg-rose-50 text-rose-800',
      accent: 'text-rose-700',
      bar: 'bg-rose-500',
    },
    neutral: {
      badge: 'border-slate-200 bg-slate-100 text-slate-700',
      accent: 'text-slate-700',
      bar: 'bg-slate-400',
    },
  } as const;

  const activeStyle = bandStyles[actual.band];
  const simStyle = bandStyles[simulated.band];

  return (
    <div className={isAuthenticated ? 'space-y-6' : 'min-h-screen bg-slate-50'}>
      {!isAuthenticated && (
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              {onNavigateWelcome && (
                <button
                  type="button"
                  onClick={onNavigateWelcome}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Welcome
                </button>
              )}
              <span className="text-slate-300">/</span>
              <span className="font-display text-xl tracking-wide text-slate-900">
                SIST Student Portal
              </span>
            </div>
            <div className="flex items-center gap-2">
              {onNavigateCgpa && (
                <button
                  type="button"
                  onClick={onNavigateCgpa}
                  className="hidden rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 sm:inline-flex"
                >
                  CGPA Calculator
                </button>
              )}
              {onNavigateGradePoints && (
                <button
                  type="button"
                  onClick={onNavigateGradePoints}
                  className="hidden rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 sm:inline-flex"
                >
                  Grade Points
                </button>
              )}
              {onNavigateInstall && (
                <button
                  type="button"
                  onClick={onNavigateInstall}
                  className="hidden rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 md:inline-flex"
                >
                  Install Guide
                </button>
              )}
              <PWAInstallButton compact />
              {onNavigateLogin && (
                <button
                  type="button"
                  onClick={onNavigateLogin}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      <main className={isAuthenticated ? 'space-y-6' : 'mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6'}>
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700">
                <Calculator className="h-3.5 w-3.5" />
                Sathyabama 80% Attendance Policy · Public Calculator
              </div>
              <h1 className="mt-1 font-display text-4xl leading-none tracking-wide text-slate-900">
                80% Attendance Calculator &amp; Recovery Planner
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-600">
                Compute your exact attendance percentage, permissible skip hours, or consecutive recovery hours needed to reach the 80% Sathyabama exam eligibility threshold. Works without signing in.
              </p>
            </div>
            {!isAuthenticated && onNavigateLogin && (
              <button
                type="button"
                onClick={onNavigateLogin}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sync My ERP Attendance
              </button>
            )}
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            {/* Inputs */}
            <div className="space-y-4 lg:col-span-5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pub-attended" className="block text-xs font-semibold text-slate-700">
                    Attended Hours (A)
                  </label>
                  <input
                    id="pub-attended"
                    type="number"
                    min={0}
                    max={2000}
                    step={1}
                    value={attendedStr}
                    onChange={(e) => {
                      setAttendedStr(e.target.value);
                      setSimPresent(0);
                      setSimAbsent(0);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-lg font-bold text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>
                <div>
                  <label htmlFor="pub-total" className="block text-xs font-semibold text-slate-700">
                    Total Marked Hours (T)
                  </label>
                  <input
                    id="pub-total"
                    type="number"
                    min={0}
                    max={2000}
                    step={1}
                    value={totalStr}
                    onChange={(e) => {
                      setTotalStr(e.target.value);
                      setSimPresent(0);
                      setSimAbsent(0);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-lg font-bold text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>
              </div>

              {parsed.error && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {parsed.error}
                </p>
              )}

              {/* Quick preset buttons */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Quick Test Presets
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {VALIDATION_EXAMPLES.map((ex) => (
                    <button
                      key={`${ex.attended}-${ex.total}`}
                      type="button"
                      onClick={() => {
                        setAttendedStr(String(ex.attended));
                        setTotalStr(String(ex.total));
                        setSimPresent(0);
                        setSimAbsent(0);
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
                    >
                      {ex.attended}/{ex.total}
                    </button>
                  ))}
                </div>
              </div>

              {/* Separate What-If Simulator */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg tracking-wide text-slate-900">
                    What-If Simulator (Separate Preview)
                  </h2>
                  {isSimulating && (
                    <button
                      type="button"
                      onClick={() => {
                        setSimPresent(0);
                        setSimAbsent(0);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset
                    </button>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Preview attending or skipping upcoming hours without altering your entered record.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSimPresent((v) => v + 1)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    +1 Present ({simPresent})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimAbsent((v) => v + 1)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                  >
                    <MinusCircle className="h-3.5 w-3.5" />
                    +1 Absent ({simAbsent})
                  </button>
                </div>
              </div>
            </div>

            {/* Live Result Display */}
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-col items-center gap-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:flex-row">
                <AttendanceRing
                  percentage={actual.percentage}
                  targetPercent={80}
                  hasClasses={actual.hasClasses}
                  size={128}
                  strokeWidth={10}
                  label={actual.statusLabel}
                />
                <div className="flex-1 text-center sm:text-left">
                  <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${activeStyle.badge}`}
                    >
                      {actual.statusLabel}
                    </span>
                    <span className="font-mono text-xs text-slate-500">
                      Attended: {actual.attended} · Absent: {actual.absent} · Total: {actual.total}
                    </span>
                  </div>
                  <p className={`mt-2 text-lg font-bold ${activeStyle.accent}`} data-testid="attendance-guidance">
                    {actual.guidanceText}
                  </p>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-left">
                    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Exact %
                      </p>
                      <p className="mt-0.5 font-mono text-base font-bold text-slate-900" data-testid="attendance-percent">
                        {actual.formattedPercentage}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Can Skip
                      </p>
                      <p className="mt-0.5 font-mono text-base font-bold text-emerald-700" data-testid="attendance-can-skip">
                        {actual.hasClasses ? `${actual.canSkip} hrs` : '—'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Must Attend
                      </p>
                      <p className="mt-0.5 font-mono text-base font-bold text-rose-700" data-testid="attendance-must-attend">
                        {actual.hasClasses ? `${actual.mustAttend} hrs` : '—'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {isSimulating && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-800">
                      Simulated Preview (+{simPresent} Present, +{simAbsent} Absent)
                    </span>
                    <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${simStyle.badge}`}>
                      {simulated.formattedPercentage} · {simulated.statusLabel}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-indigo-950">
                    {simulated.guidanceText}
                  </p>
                  <p className="mt-1 font-mono text-xs text-indigo-700">
                    Simulated record: {simulated.attended} / {simulated.total} hours (Actual record remains {actual.attended} / {actual.total})
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Exact Formulas & Example Validation Table */}
        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="font-display text-2xl tracking-wide text-slate-900">
              Exact 80% Mathematical Formulas
            </h2>
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-600">
              <div className="rounded-xl bg-slate-50 p-3 font-mono text-slate-800">
                Attendance % = (A / T) × 100
                <br />
                Permissible Skip Hours (≥80%) = floor((5A − 4T) / 4)
                <br />
                Required Recovery Hours (&lt;80%) = max(0, 4T − 5A)
              </div>
              <p>
                Color bands use exact unrounded ratios: <strong>Emerald (&gt;83%)</strong>,{' '}
                <strong>Amber (80%–83% inclusive)</strong>, <strong>Rose (&lt;80%)</strong>, and{' '}
                <strong>Neutral Gray (0/0 No data)</strong>.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="font-display text-2xl tracking-wide text-slate-900">
              Reference Scenarios
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-1.5 pr-2 font-semibold">Hours</th>
                    <th className="py-1.5 pr-2 font-semibold">%</th>
                    <th className="py-1.5 pr-2 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {VALIDATION_EXAMPLES.map((ex) => {
                    const r = calculateAttendance(ex.attended, ex.total, 80);
                    return (
                      <tr key={`${ex.attended}-${ex.total}`}>
                        <td className="py-2 pr-2 font-mono font-semibold text-slate-800">
                          {ex.attended}/{ex.total}
                        </td>
                        <td className="py-2 pr-2 font-mono text-slate-700">{r.formattedPercentage}</td>
                        <td className="py-2 text-slate-600">{r.guidanceText}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal-600" />
            <span>
              Independent student portal utility — calculations run locally in your browser without sending data to university servers.
            </span>
          </div>
          {onNavigateGradePoints && (
            <button
              type="button"
              onClick={onNavigateGradePoints}
              className="font-semibold text-teal-700 hover:underline"
            >
              View Sathyabama Grade Points →
            </button>
          )}
        </footer>
      </main>
    </div>
  );
}

export default PublicAttendanceCalculatorView;
