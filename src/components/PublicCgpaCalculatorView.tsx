import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  LogIn,
  Plus,
  RotateCcw,
  Target,
  Trash2,
} from 'lucide-react';
import {
  SIST_GRADE_POINTS,
  SIST_ORDERED_GRADES,
  calculateSistSemesterGpa,
  calculateSistTargetCgpa,
  gradeToResultStatus,
  isSistPassingGrade,
  type SistCourseResult,
  type SistGradeLetter,
} from '../core/sistGpaEngine';
import { PWAInstallButton } from './PWAInstallButton';

interface EditableCourseRow {
  id: string;
  courseCode: string;
  courseName: string;
  credits: number;
  grade: SistGradeLetter;
}

const DEFAULT_COURSES: EditableCourseRow[] = [
  { id: 'c1', courseCode: 'SCSA1601', courseName: 'Compiler Design', credits: 4, grade: 'A++' },
  { id: 'c2', courseCode: 'SCSA1602', courseName: 'Machine Learning Systems', credits: 3, grade: 'A+' },
  { id: 'c3', courseCode: 'SCSA1603', courseName: 'Computer Networks', credits: 3, grade: 'B++' },
  { id: 'c4', courseCode: 'SCSA1604', courseName: 'Cloud Architecture', credits: 3, grade: 'A+' },
  { id: 'c5', courseCode: 'SCSA2601', courseName: 'Machine Learning Lab', credits: 2, grade: 'A++' },
];

interface PublicCgpaCalculatorViewProps {
  isAuthenticated?: boolean;
  onNavigateLogin?: () => void;
  onNavigateWelcome?: () => void;
  onNavigateAttendance?: () => void;
  onNavigateGradePoints?: () => void;
  onNavigateInstall?: () => void;
}

export function PublicCgpaCalculatorView({
  isAuthenticated = false,
  onNavigateLogin,
  onNavigateWelcome,
  onNavigateAttendance,
  onNavigateGradePoints,
  onNavigateInstall,
}: PublicCgpaCalculatorViewProps) {
  const [rows, setRows] = useState<EditableCourseRow[]>(DEFAULT_COURSES);
  const [prevCgpaStr, setPrevCgpaStr] = useState('8.40');
  const [prevCreditsStr, setPrevCreditsStr] = useState('80');
  const [targetCgpaStr, setTargetCgpaStr] = useState('8.75');
  const [futureCreditsStr, setFutureCreditsStr] = useState('40');

  const semesterCalc = useMemo(() => {
    const mapped: SistCourseResult[] = rows.map((row) => ({
      courseCode: row.courseCode || 'COURSE',
      courseName: row.courseName || 'Untitled Course',
      semester: 1,
      credits: Math.max(0, Math.min(12, Math.trunc(row.credits || 0))),
      internalMarks: null,
      externalMarks: null,
      totalMarks: null,
      letterGrade: row.grade,
      gradePoints: SIST_GRADE_POINTS[row.grade],
      resultStatus: row.credits === 0 ? 'AUDIT_PASS' : gradeToResultStatus(row.grade),
      isAudit: row.credits === 0,
    }));
    return calculateSistSemesterGpa(mapped, 1, 'Current Calculation');
  }, [rows]);

  const cumulativeSummary = useMemo(() => {
    const prevCgpa = Math.min(10, Math.max(0, Number(prevCgpaStr) || 0));
    const prevCredits = Math.max(0, Math.trunc(Number(prevCreditsStr) || 0));
    const prevPoints = prevCgpa * prevCredits;
    const totalCredits = prevCredits + semesterCalc.clearedCredits;
    const totalPoints = prevPoints + semesterCalc.totalCreditPoints;
    const combinedCgpa = totalCredits > 0 ? totalPoints / totalCredits : null;
    return {
      prevCredits,
      prevPoints,
      totalCredits,
      totalPoints,
      combinedCgpa,
      formattedCombinedCgpa: combinedCgpa !== null ? combinedCgpa.toFixed(2) : 'N/A',
    };
  }, [prevCgpaStr, prevCreditsStr, semesterCalc]);

  const targetPlan = useMemo(() => {
    const targetCgpa = Math.min(10, Math.max(0, Number(targetCgpaStr) || 8.5));
    const futureCredits = Math.max(0, Math.trunc(Number(futureCreditsStr) || 0));
    return calculateSistTargetCgpa({
      cumulativeCreditPoints: cumulativeSummary.totalPoints,
      completedCredits: cumulativeSummary.totalCredits,
      futureCredits,
      targetCgpa,
    });
  }, [cumulativeSummary, targetCgpaStr, futureCreditsStr]);

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      {
        id: `c-${Date.now()}`,
        courseCode: `SCSA160${prev.length + 1}`,
        courseName: `Subject ${prev.length + 1}`,
        credits: 3,
        grade: 'A+',
      },
    ]);
  };

  const updateRow = (id: string, patch: Partial<EditableCourseRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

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
                Sathyabama Regulations 2019 &amp; 2023 · Credit-Weighted Engine
              </div>
              <h1 className="mt-1 font-display text-4xl leading-none tracking-wide text-slate-900">
                SIST GPA, CGPA &amp; Target Planner
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-600">
                Uses the official Sathyabama letter grade scale (A++ = 10 down to C = 6). Automatically excludes RA, AAA, W, ABS, and 0-credit audit courses from both numerator and denominator.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRows(DEFAULT_COURSES)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Sample
              </button>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Course
              </button>
            </div>
          </div>

          {/* Summary KPI strip */}
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Semester GPA
              </p>
              <p className="mt-1 font-mono text-3xl font-bold text-slate-900" data-testid="public-sem-gpa">
                {semesterCalc.formattedGpa}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {semesterCalc.totalCreditPoints} credit points ÷ {semesterCalc.clearedCredits} cleared credits
              </p>
            </div>
            <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                Projected Cumulative CGPA
              </p>
              <p className="mt-1 font-mono text-3xl font-bold text-teal-900" data-testid="public-cgpa">
                {cumulativeSummary.formattedCombinedCgpa}
              </p>
              <p className="mt-1 text-xs text-teal-700">
                Credit-weighted across {cumulativeSummary.totalCredits} total cleared credits
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Excluded Courses
              </p>
              <p className="mt-1 font-mono text-3xl font-bold text-slate-900">
                {semesterCalc.pendingArrearCount + semesterCalc.auditPassedCount + semesterCalc.auditFailedCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {semesterCalc.pendingArrearCount} RA/AAA/W/ABS · {semesterCalc.auditPassedCount + semesterCalc.auditFailedCount} audit (0 cr)
              </p>
            </div>
          </div>

          {/* Editable Courses Table */}
          <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Subject Name / Code</th>
                  <th className="px-3 py-2.5 font-semibold">Credits</th>
                  <th className="px-3 py-2.5 font-semibold">Letter Grade</th>
                  <th className="px-3 py-2.5 font-semibold">GP</th>
                  <th className="px-3 py-2.5 font-semibold">Credit Points</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {rows.map((row) => {
                  const gp = SIST_GRADE_POINTS[row.grade];
                  const isExcluded = row.credits <= 0 || !isSistPassingGrade(row.grade);
                  return (
                    <tr key={row.id} className={isExcluded ? 'bg-slate-50/80' : ''}>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={row.courseName}
                          onChange={(e) => updateRow(row.id, { courseName: e.target.value })}
                          aria-label="Course name"
                          className="w-full min-w-[160px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-900 outline-none focus:border-teal-600"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          max={12}
                          value={row.credits}
                          onChange={(e) =>
                            updateRow(row.id, { credits: Math.max(0, Math.min(12, Number(e.target.value) || 0)) })
                          }
                          aria-label="Course credits"
                          className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 font-mono text-xs font-semibold text-slate-900 outline-none focus:border-teal-600"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={row.grade}
                          onChange={(e) => updateRow(row.id, { grade: e.target.value as SistGradeLetter })}
                          aria-label="Course grade"
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 outline-none focus:border-teal-600"
                        >
                          {SIST_ORDERED_GRADES.map((g) => (
                            <option key={g} value={g}>
                              {g} ({SIST_GRADE_POINTS[g]})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2 font-mono font-semibold text-slate-700">{gp}</td>
                      <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                        {isExcluded ? (
                          <span className="text-[11px] font-medium text-slate-400">Excluded</span>
                        ) : (
                          row.credits * gp
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeRow(row.id)}
                          aria-label={`Remove ${row.courseName}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-xs text-slate-500">
                      No courses added. Click &ldquo;Add Course&rdquo; to calculate GPA.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Prior CGPA + Target CGPA Planner */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 text-teal-600" />
            <h2 className="font-display text-2xl tracking-wide text-slate-900">
              Target CGPA Planner
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Combine your prior completed credits with upcoming semester credits to compute the exact average future GPA required and your maximum achievable CGPA.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Prior CGPA</label>
              <input
                type="number"
                min={0}
                max={10}
                step={0.01}
                value={prevCgpaStr}
                onChange={(e) => setPrevCgpaStr(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm font-semibold text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Prior Cleared Credits</label>
              <input
                type="number"
                min={0}
                max={300}
                step={1}
                value={prevCreditsStr}
                onChange={(e) => setPrevCreditsStr(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm font-semibold text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Target CGPA</label>
              <input
                type="number"
                min={5}
                max={10}
                step={0.05}
                value={targetCgpaStr}
                onChange={(e) => setTargetCgpaStr(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm font-semibold text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Upcoming Credits</label>
              <input
                type="number"
                min={0}
                max={200}
                step={1}
                value={futureCreditsStr}
                onChange={(e) => setFutureCreditsStr(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm font-semibold text-slate-900"
              />
            </div>
          </div>

          <div
            className={`mt-4 rounded-xl border p-4 ${
              targetPlan.achievable
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                : 'border-rose-200 bg-rose-50/80 text-rose-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-bold">{targetPlan.message}</p>
              <div className="flex gap-4 font-mono text-xs font-semibold">
                <span>Required GPA: {targetPlan.formattedRequiredGpa}</span>
                <span>Max Achievable CGPA: {targetPlan.formattedMaximumCgpa}</span>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default PublicCgpaCalculatorView;
