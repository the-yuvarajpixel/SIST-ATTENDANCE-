import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Target,
} from 'lucide-react';
import type { ResultsPayload } from '../core/types';
import {
  buildSistCoursesFromPayload,
  calculateSistCgpa,
  calculateSistTargetCgpa,
  evaluateSistDegreeClassification,
} from '../core/sistGpaEngine';

interface SistCgpaPlannerPanelProps {
  results: ResultsPayload | null;
  isLiveMode?: boolean;
}

const DEFAULT_UPCOMING_CREDITS: Record<number, number> = {
  6: 22,
  7: 20,
  8: 16,
};

export function SistCgpaPlannerPanel({
  results,
  isLiveMode = false,
}: SistCgpaPlannerPanelProps) {
  const { courses, termLabels } = useMemo(
    () => buildSistCoursesFromPayload(results, isLiveMode),
    [results, isLiveMode]
  );

  const cgpaSummary = useMemo(
    () => calculateSistCgpa(courses, termLabels),
    [courses, termLabels]
  );

  const upcomingSemesters = useMemo(() => {
    const startSem = Math.max(1, (results?.currentSemester ?? cgpaSummary.semestersCompleted + 1));
    const list: number[] = [];
    for (let s = startSem; s <= 8; s++) {
      list.push(s);
    }
    return list.length > 0 ? list : [8];
  }, [results?.currentSemester, cgpaSummary.semestersCompleted]);

  const [selectedUpcoming, setSelectedUpcoming] = useState<Record<number, boolean>>(() => {
    const init: Record<number, boolean> = {};
    for (const s of [6, 7, 8]) init[s] = true;
    return init;
  });

  const [semesterCredits, setSemesterCredits] = useState<Record<number, number>>(
    DEFAULT_UPCOMING_CREDITS
  );
  const [targetCgpaStr, setTargetCgpaStr] = useState('8.75');

  const futureCredits = useMemo(() => {
    let total = 0;
    for (const sem of upcomingSemesters) {
      if (selectedUpcoming[sem] ?? true) {
        total += Math.max(0, Math.trunc(semesterCredits[sem] ?? 20));
      }
    }
    return total;
  }, [upcomingSemesters, selectedUpcoming, semesterCredits]);

  const targetPlan = useMemo(
    () =>
      calculateSistTargetCgpa({
        cumulativeCreditPoints: cgpaSummary.cumulativeCreditPoints,
        completedCredits: cgpaSummary.cumulativeClearedCredits,
        futureCredits,
        targetCgpa: Number(targetCgpaStr) || 8.5,
      }),
    [cgpaSummary, futureCredits, targetCgpaStr]
  );

  const classification = useMemo(
    () =>
      evaluateSistDegreeClassification({
        cgpa: cgpaSummary.cgpa,
        completedCredits: cgpaSummary.cumulativeClearedCredits,
        pendingArrearCount: cgpaSummary.pendingArrearCount,
        hadAnyArrearHistory: cgpaSummary.hadAnyArrearHistory,
        semestersTaken: cgpaSummary.semestersCompleted,
        allAuditCoursesCleared: cgpaSummary.auditCourses.every((a) => a.passed),
      }),
    [cgpaSummary]
  );

  return (
    <section className="space-y-5">
      {/* Exact Credit-Weighted CGPA & KPI Strip */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              <GraduationCap className="h-3.5 w-3.5" />
              Sathyabama Regulations 2019 &amp; 2023 · Exact Credit-Weighted Engine
            </div>
            <h2 className="mt-1 font-display text-3xl leading-none tracking-wide text-slate-900 dark:text-slate-100">
              Cumulative CGPA, Semester GPAs &amp; Target Planner
            </h2>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              Computed strictly as Cumulative Credit Points ÷ Cumulative Cleared Credits (never an arithmetic average of semester GPAs). Excludes RA, AAA, W, ABS, and 0-credit audit courses.
            </p>
          </div>

          <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-right dark:border-teal-800/60 dark:bg-teal-950/50">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Exact Cumulative CGPA
            </p>
            <p
              className="font-mono text-3xl font-bold text-teal-950 dark:text-teal-200"
              data-testid="sist-exact-cgpa"
            >
              {cgpaSummary.formattedCgpa}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Cumulative Credit Points
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-slate-100">
              {cgpaSummary.cumulativeCreditPoints}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Cleared Credits
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-slate-100">
              {cgpaSummary.cumulativeClearedCredits}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pending Arrears
            </p>
            <p
              className={`mt-1 font-mono text-xl font-bold ${
                cgpaSummary.pendingArrearCount > 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {cgpaSummary.pendingArrearCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Degree Standing
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
              {classification.tier}
            </p>
          </div>
        </div>

        {/* Semester-wise GPA cards */}
        {cgpaSummary.semesterBreakdown.length > 0 && (
          <div className="mt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Semester-Wise Independent GPA
            </h3>
            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {cgpaSummary.semesterBreakdown.map((sem) => (
                <div
                  key={sem.semester}
                  className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Sem {sem.semester}
                    </span>
                    <span className="font-mono text-base font-bold text-teal-700 dark:text-teal-400">
                      {sem.formattedGpa}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {sem.clearedCredits} cr · {sem.totalCreditPoints} pts
                  </p>
                  {sem.pendingArrearCount > 0 && (
                    <p className="mt-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                      {sem.pendingArrearCount} RA/excluded
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Target CGPA Planner + Degree Classification */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            <h3 className="font-display text-2xl tracking-wide text-slate-900 dark:text-slate-100">
              Target CGPA Planner
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Select your upcoming semesters and expected credits to compute the exact required average future GPA and maximum achievable CGPA.
          </p>

          <div className="mt-4 flex flex-wrap items-end gap-4">
            <div>
              <label
                htmlFor="sist-target-cgpa"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Target CGPA
              </label>
              <input
                id="sist-target-cgpa"
                type="number"
                min={5}
                max={10}
                step={0.05}
                value={targetCgpaStr}
                onChange={(e) => setTargetCgpaStr(e.target.value)}
                className="mt-1 w-28 rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {upcomingSemesters.map((sem) => {
                const checked = selectedUpcoming[sem] ?? true;
                return (
                  <div
                    key={sem}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${
                      checked
                        ? 'border-teal-300 bg-teal-50/60 text-slate-900 dark:border-teal-700/70 dark:bg-teal-950/40 dark:text-slate-100'
                        : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-500'
                    }`}
                  >
                    <label className="flex cursor-pointer items-center gap-1.5 font-semibold">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedUpcoming((prev) => ({ ...prev, [sem]: e.target.checked }))
                        }
                        className="rounded border-slate-300 text-teal-600"
                      />
                      Sem {sem}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={40}
                      value={semesterCredits[sem] ?? 20}
                      disabled={!checked}
                      aria-label={`Semester ${sem} expected credits`}
                      onChange={(e) =>
                        setSemesterCredits((prev) => ({
                          ...prev,
                          [sem]: Math.max(0, Math.min(40, Number(e.target.value) || 0)),
                        }))
                      }
                      className="w-12 rounded-md border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">cr</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            className={`mt-4 rounded-xl border p-4 ${
              targetPlan.achievable
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                : 'border-rose-200 bg-rose-50/80 text-rose-950 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200'
            }`}
          >
            <p className="text-sm font-bold">{targetPlan.message}</p>
            <div className="mt-2.5 flex flex-wrap gap-4 font-mono text-xs font-semibold">
              <span>Upcoming Credits: {targetPlan.futureCredits}</span>
              <span>Required Future GPA: {targetPlan.formattedRequiredGpa}</span>
              <span>Max Achievable CGPA: {targetPlan.formattedMaximumCgpa}</span>
            </div>
          </div>
        </div>

        {/* Degree Classification + Audit Courses */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h3 className="font-display text-2xl tracking-wide text-slate-900 dark:text-slate-100">
                Degree Classification Check
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{classification.summary}</p>
            <ul className="mt-3 space-y-2">
              {classification.checks.map((chk) => (
                <li key={chk.label} className="flex items-start gap-2 text-xs">
                  {chk.met ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                  <div>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {chk.label}:
                    </span>{' '}
                    <span className="text-slate-600 dark:text-slate-400">{chk.detail}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {cgpaSummary.auditCourses.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                <h4 className="font-display text-lg tracking-wide text-slate-900 dark:text-slate-100">
                  Mandatory Audit Courses (0 Credits · Excluded from CGPA)
                </h4>
              </div>
              <div className="mt-2.5 space-y-2">
                {cgpaSummary.auditCourses.map((audit) => (
                  <div
                    key={`${audit.semester}-${audit.courseCode}`}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {audit.courseCode} — {audit.courseName}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          audit.passed
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                        }`}
                      >
                        {audit.statusLabel}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      Attendance: {audit.attendancePct !== null ? `${audit.attendancePct}%` : '—'} (min 80%) · LMS Assignment:{' '}
                      {audit.lmsAssignmentPct !== null ? `${audit.lmsAssignmentPct}%` : '—'} (min 50%)
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default SistCgpaPlannerPanel;
