import { ArrowLeft, Award, BookOpen, CheckCircle2, LogIn, ShieldAlert } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface GradePointsReferenceViewProps {
  isAuthenticated?: boolean;
  onNavigateLogin?: () => void;
  onNavigateWelcome?: () => void;
  onNavigateAttendance?: () => void;
  onNavigateCgpa?: () => void;
  onNavigateInstall?: () => void;
}

const GRADE_SCALE_ROWS = [
  { grade: 'A++', marks: '90 – 100', points: '10', status: 'Pass', meaning: 'Outstanding' },
  { grade: 'A+', marks: '80 – 89', points: '9', status: 'Pass', meaning: 'Excellent' },
  { grade: 'B++', marks: '70 – 79', points: '8', status: 'Pass', meaning: 'Very Good' },
  { grade: 'B+', marks: '60 – 69', points: '7', status: 'Pass', meaning: 'Good' },
  { grade: 'C', marks: '50 – 59', points: '6', status: 'Pass', meaning: 'Satisfactory' },
  { grade: 'RA', marks: '< 50 or ESE < 30%', points: '0', status: 'Excluded', meaning: 'Reappearance Required (Arrear)' },
  { grade: 'AAA', marks: '—', points: '0', status: 'Excluded', meaning: 'Absent for End Semester Exam' },
  { grade: 'W', marks: '—', points: '0', status: 'Excluded', meaning: 'Authorized Withdrawal' },
  { grade: 'ABS', marks: '—', points: '0', status: 'Excluded', meaning: 'Absent / Not Permitted' },
];

const DEGREE_CLASSIFICATIONS = [
  {
    tier: 'First Class with Exemplary',
    cgpa: '≥ 9.00',
    conditions: 'All courses cleared in the first attempt within 8 semesters (no arrear history).',
  },
  {
    tier: 'First Class with Distinction',
    cgpa: '≥ 7.50',
    conditions: 'All courses cleared in the first attempt within 8 semesters (no arrear history).',
  },
  {
    tier: 'First Class',
    cgpa: '≥ 6.00',
    conditions: 'All credit-bearing and mandatory audit courses cleared within 8 semesters.',
  },
  {
    tier: 'Second Class',
    cgpa: '≥ 5.00',
    conditions: 'All credit-bearing and mandatory audit courses cleared within 12 semesters.',
  },
];

export function GradePointsReferenceView({
  isAuthenticated = false,
  onNavigateLogin,
  onNavigateWelcome,
  onNavigateAttendance,
  onNavigateCgpa,
  onNavigateInstall,
}: GradePointsReferenceViewProps) {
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
              {onNavigateAttendance && (
                <button
                  type="button"
                  onClick={onNavigateAttendance}
                  className="hidden rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 sm:inline-flex"
                >
                  Attendance Calculator
                </button>
              )}
              {onNavigateCgpa && (
                <button
                  type="button"
                  onClick={onNavigateCgpa}
                  className="hidden rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 sm:inline-flex"
                >
                  CGPA Calculator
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
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700">
            <BookOpen className="h-3.5 w-3.5" />
            Sathyabama Academic Regulations 2019 &amp; 2023
          </div>
          <h1 className="mt-1 font-display text-4xl leading-none tracking-wide text-slate-900">
            Official Grade Points, Pass Rules &amp; Degree Classification
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">
            Reference guide for Sathyabama Institute of Science and Technology letter grades, dual passing minimums, credit-weighted GPA/CGPA computation, arrear replacement, and degree classification eligibility.
          </p>

          <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Letter Grade</th>
                  <th className="px-4 py-3 font-semibold">Total Marks Range</th>
                  <th className="px-4 py-3 font-semibold">Grade Points</th>
                  <th className="px-4 py-3 font-semibold">CGPA Inclusion</th>
                  <th className="px-4 py-3 font-semibold">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {GRADE_SCALE_ROWS.map((row) => (
                  <tr key={row.grade}>
                    <td className="px-4 py-2.5 font-mono text-sm font-bold text-slate-900">
                      {row.grade}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-700">{row.marks}</td>
                    <td className="px-4 py-2.5 font-mono font-bold text-teal-700">{row.points}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          row.status === 'Pass'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {row.status === 'Pass' ? 'Included (Cleared)' : 'Excluded (Numerator & Denominator)'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{row.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-amber-600" />
              <h2 className="font-display text-2xl tracking-wide text-slate-900">
                Dual Passing Requirements
              </h2>
            </div>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-600">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                <span>
                  <strong>50% Overall Minimum:</strong> Combined internal + converted external marks must be at least <strong>50 / 100</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                <span>
                  <strong>30% End-Semester Minimum:</strong> Must score at least <strong>30 / 100</strong> in Theory ESE or <strong>15 / 50</strong> in Practical ESE. Failing this yields <strong>RA</strong> even if total ≥ 50.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                <span>
                  <strong>Official ERP Precedence:</strong> Official published ERP letter grades always override estimated predictions.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="font-display text-2xl tracking-wide text-slate-900">
              GPA, CGPA, Arrears &amp; Audit Rules
            </h2>
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-600">
              <div className="rounded-xl bg-slate-50 p-3 font-mono text-slate-800">
                GPA = Σ(Cleared Credits × Grade Points) / Σ(Cleared Credits)
                <br />
                CGPA = Σ(All Cleared Credit Points) / Σ(All Cleared Credits)
              </div>
              <p>
                <strong>No Arithmetic Averaging:</strong> CGPA is always credit-weighted across all semesters, never the simple average of semester GPAs.
              </p>
              <p>
                <strong>Arrear Clearance:</strong> Once an RA/AAA/W/ABS course is passed in a later attempt, only the newly earned passing grade and credits are counted once.
              </p>
              <p>
                <strong>Mandatory Audit Courses (0 Credits):</strong> Require ≥ 80% attendance and ≥ 50% LMS assignment marks; tracked separately and excluded from CGPA.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-teal-600" />
            <h2 className="font-display text-2xl tracking-wide text-slate-900">
              Degree Classification Conditions
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Degree classification is never awarded on CGPA alone — first-attempt clearance, total duration, and complete course clearance are strictly verified.
          </p>
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Classification</th>
                  <th className="px-4 py-2.5 font-semibold">Minimum CGPA</th>
                  <th className="px-4 py-2.5 font-semibold">Mandatory Eligibility Conditions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {DEGREE_CLASSIFICATIONS.map((item) => (
                  <tr key={item.tier}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{item.tier}</td>
                    <td className="px-4 py-2.5 font-mono font-bold text-teal-700">{item.cgpa}</td>
                    <td className="px-4 py-2.5 text-slate-600">{item.conditions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

export default GradePointsReferenceView;
