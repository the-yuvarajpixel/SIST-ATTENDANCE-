import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Calculator,
  CheckCircle2,
  FlaskConical,
  GraduationCap,
  Layers,
  RotateCcw,
} from 'lucide-react';
import type { ResultsPayload } from '../core/types';
import {
  PRACTICAL_MAX,
  THEORY_MAX,
  adaptErpCaeMarksToSistSubjects,
  calculateAllTargetGradeRequirements,
  calculatePracticalMarks,
  calculateTheoryMarks,
  formatMarkValue,
  validateMarkInput,
  type CourseAssessmentScheme,
  type SistMarksSubjectRecord,
} from '../core/sistMarksCalculator';
import {
  SIST_GRADE_POINTS,
  buildSistCoursesFromPayload,
  type SistGradeLetter,
} from '../core/sistGpaEngine';

type SubTab = 'cae-internal' | 'semester-results' | 'grade-predictor';

interface SistMarksCalculatorPanelProps {
  results: ResultsPayload | null;
  isLiveMode?: boolean;
}

function parseOptionalNumber(raw: string): number | null {
  if (raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function SistMarksCalculatorPanel({
  results,
  isLiveMode = false,
}: SistMarksCalculatorPanelProps) {
  const [activeTab, setActiveTab] = useState<SubTab>('cae-internal');

  const initialSubjects = useMemo(() => adaptErpCaeMarksToSistSubjects(results), [results]);
  const [subjects, setSubjects] = useState<SistMarksSubjectRecord[]>(initialSubjects);
  const [selectedCode, setSelectedCode] = useState<string>(initialSubjects[0]?.courseCode ?? '');
  const [targetGrade, setTargetGrade] = useState<'A++' | 'A+' | 'B++' | 'B+' | 'C'>('A+');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setSubjects(initialSubjects);
    if (initialSubjects.length > 0 && !initialSubjects.some((s) => s.courseCode === selectedCode)) {
      setSelectedCode(initialSubjects[0].courseCode);
    }
  }, [initialSubjects, selectedCode]);

  const { courses: semesterCourses, termLabels } = useMemo(
    () => buildSistCoursesFromPayload(results, isLiveMode),
    [results, isLiveMode]
  );

  const availableSemesters = useMemo(() => {
    const sems = new Set<number>();
    if (results?.currentSemester) sems.add(results.currentSemester);
    for (const c of semesterCourses) sems.add(c.semester);
    return [...sems].sort((a, b) => b - a);
  }, [results?.currentSemester, semesterCourses]);

  const [selectedSemester, setSelectedSemester] = useState<number>(
    results?.currentSemester ?? availableSemesters[0] ?? 6
  );

  useEffect(() => {
    if (results?.currentSemester) {
      setSelectedSemester(results.currentSemester);
    }
  }, [results?.currentSemester]);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.courseCode === selectedCode) ?? subjects[0] ?? null,
    [subjects, selectedCode]
  );

  const updateSubject = (code: string, patch: Partial<SistMarksSubjectRecord>) => {
    setSubjects((prev) =>
      prev.map((item) =>
        item.courseCode === code
          ? {
              ...item,
              ...patch,
              // Once student edits raw CAE/assignment/model inputs, compute directly from raw inputs
              erpPreScaledInternal:
                patch.cae1 !== undefined ||
                patch.cae2 !== undefined ||
                patch.assignment !== undefined ||
                patch.continuousAssessment !== undefined ||
                patch.modelPractical !== undefined
                  ? false
                  : item.erpPreScaledInternal,
            }
          : item
      )
    );
  };

  const handleNumericField = (
    code: string,
    field: keyof SistMarksSubjectRecord,
    raw: string,
    max: number,
    label: string
  ) => {
    const check = validateMarkInput(raw, max, label);
    if (!check.ok) {
      setValidationError(check.error ?? 'Invalid mark input.');
      return;
    }
    setValidationError(null);
    updateSubject(code, { [field]: parseOptionalNumber(raw) } as Partial<SistMarksSubjectRecord>);
  };

  const evaluateSubject = (subj: SistMarksSubjectRecord) =>
    subj.scheme === 'practical'
      ? calculatePracticalMarks({
          continuousAssessment: subj.continuousAssessment,
          modelPractical: subj.modelPractical,
          endSemesterPractical: subj.endSemesterPractical,
          erpInternalMarks: subj.erpInternalMarks,
          erpPreScaledInternal: subj.erpPreScaledInternal,
          officialGrade: subj.officialGrade,
        })
      : calculateTheoryMarks({
          cae1: subj.cae1,
          cae2: subj.cae2,
          assignment: subj.assignment,
          eseMarks: subj.eseMarks,
          erpInternalMarks: subj.erpInternalMarks,
          erpPreScaledInternal: subj.erpPreScaledInternal,
          officialGrade: subj.officialGrade,
        });

  const selectedEval = selectedSubject ? evaluateSubject(selectedSubject) : null;
  const targetRequirements = useMemo(() => {
    if (!selectedSubject || selectedEval?.internalMarks === null || selectedEval === null) {
      return [];
    }
    return calculateAllTargetGradeRequirements(
      selectedEval.internalMarks,
      selectedSubject.scheme
    );
  }, [selectedSubject, selectedEval]);

  const activeTargetReq = targetRequirements.find((r) => r.grade === targetGrade) ?? null;

  const filteredSemesterCourses = useMemo(
    () => semesterCourses.filter((c) => c.semester === selectedSemester),
    [semesterCourses, selectedSemester]
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      {/* Header + Semester Selector */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700">
            <Calculator className="h-3.5 w-3.5" />
            Sathyabama Regulations 2019 &amp; 2023 · Marks &amp; Grade Engine
          </div>
          <h2 className="mt-1 font-display text-3xl leading-none tracking-wide text-slate-900">
            CAE Internal Marks, Semester Results &amp; Grade Predictor
          </h2>
          <p className="mt-1.5 max-w-2xl text-xs text-slate-600">
            Theory: CAE 1 (×0.4) + CAE 2 (×0.4) + Assignment (×0.1) = 50 Internal; ESE (×0.5) = 50 External. Practical: CA (/30) + Model (×0.4) = 50 Internal; End-Sem Practical = 50. Dual pass rule: ≥50% overall AND ≥30% ESE.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-slate-600" htmlFor="sist-marks-sem-select">
            Semester:
          </label>
          <select
            id="sist-marks-sem-select"
            value={selectedSemester}
            onChange={(e) => setSelectedSemester(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-teal-600"
          >
            {availableSemesters.map((sem) => (
              <option key={sem} value={sem}>
                {termLabels[sem] ? `Sem ${sem} · ${termLabels[sem]}` : `Semester ${sem}`}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setSubjects(initialSubjects);
              setValidationError(null);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to ERP
          </button>
        </div>
      </div>

      {/* 3 Sub-Tabs */}
      <div className="mt-5 flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
        {(
          [
            { id: 'cae-internal', label: 'CAE & Internal Marks', icon: Layers },
            { id: 'semester-results', label: 'Semester Results', icon: GraduationCap },
            { id: 'grade-predictor', label: 'Grade Predictor', icon: Award },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {validationError && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{validationError}</span>
        </div>
      )}

      {/* SUB-TAB 1: CAE & Internal Marks */}
      {activeTab === 'cae-internal' && (
        <div className="mt-5 space-y-4">
          {subjects.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
              No CAE marks published yet for this semester. Upload your ERP CAE CSV or connect your live ERP session above.
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {subjects.map((subj) => {
                const ev = evaluateSubject(subj);
                const internalPct = ev.internalMarks !== null ? (ev.internalMarks / 50) * 100 : 0;
                return (
                  <div
                    key={subj.courseCode}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-teal-700">
                            {subj.courseCode}
                          </span>
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                            {subj.scheme === 'practical' ? 'Practical' : 'Theory'}
                          </span>
                          {ev.usedPreScaledInternal && (
                            <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">
                              ERP Pre-Scaled
                            </span>
                          )}
                        </div>
                        <h3 className="mt-0.5 text-sm font-bold text-slate-900">
                          {subj.courseName}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateSubject(subj.courseCode, {
                              scheme: (subj.scheme === 'theory' ? 'practical' : 'theory') as CourseAssessmentScheme,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                          title="Switch between Theory and Practical assessment scheme"
                        >
                          <FlaskConical className="h-3 w-3" />
                          {subj.scheme === 'theory' ? 'Switch to Lab' : 'Switch to Theory'}
                        </button>
                      </div>
                    </div>

                    {/* Editable Inputs */}
                    {subj.scheme === 'theory' ? (
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500">
                            CAE 1 (/50)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={THEORY_MAX.cae1}
                            step={0.5}
                            value={subj.cae1 ?? ''}
                            placeholder="Not Pub."
                            onChange={(e) =>
                              handleNumericField(subj.courseCode, 'cae1', e.target.value, THEORY_MAX.cae1, 'CAE 1')
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900"
                          />
                          <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                            ×0.4 = {ev.cae1Converted !== null ? ev.cae1Converted.toFixed(1) : '—'}/20
                          </p>
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500">
                            CAE 2 (/50)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={THEORY_MAX.cae2}
                            step={0.5}
                            value={subj.cae2 ?? ''}
                            placeholder="Not Pub."
                            onChange={(e) =>
                              handleNumericField(subj.courseCode, 'cae2', e.target.value, THEORY_MAX.cae2, 'CAE 2')
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900"
                          />
                          <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                            ×0.4 = {ev.cae2Converted !== null ? ev.cae2Converted.toFixed(1) : '—'}/20
                          </p>
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500">
                            Assignment (/100)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={THEORY_MAX.assignment}
                            step={1}
                            value={subj.assignment ?? ''}
                            placeholder="Not Pub."
                            onChange={(e) =>
                              handleNumericField(
                                subj.courseCode,
                                'assignment',
                                e.target.value,
                                THEORY_MAX.assignment,
                                'Assignment'
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900"
                          />
                          <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                            ×0.1 = {ev.assignmentConverted !== null ? ev.assignmentConverted.toFixed(1) : '—'}/10
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500">
                            Continuous Assessment (/30)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={PRACTICAL_MAX.continuousAssessment}
                            step={0.5}
                            value={subj.continuousAssessment ?? ''}
                            placeholder="Not Pub."
                            onChange={(e) =>
                              handleNumericField(
                                subj.courseCode,
                                'continuousAssessment',
                                e.target.value,
                                PRACTICAL_MAX.continuousAssessment,
                                'Continuous Assessment'
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500">
                            Model Practical (/50 → 20)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={PRACTICAL_MAX.modelPracticalRaw}
                            step={0.5}
                            value={subj.modelPractical ?? ''}
                            placeholder="Not Pub."
                            onChange={(e) =>
                              handleNumericField(
                                subj.courseCode,
                                'modelPractical',
                                e.target.value,
                                PRACTICAL_MAX.modelPracticalRaw,
                                'Model Practical'
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900"
                          />
                          <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                            ×0.4 = {ev.modelConverted !== null ? ev.modelConverted.toFixed(1) : '—'}/20
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Internal Total Progress */}
                    <div className="mt-3 border-t border-slate-200 pt-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">Converted Internal Marks</span>
                        <span className="font-mono font-bold text-slate-900">
                          {formatMarkValue(ev.internalMarks, 50)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-teal-600 transition-all"
                          style={{ width: `${Math.min(100, Math.max(0, internalPct))}%` }}
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          Pass min ESE:{' '}
                          <strong className="font-mono text-slate-800">
                            {ev.internalMarks !== null
                              ? `${
                                  calculateAllTargetGradeRequirements(ev.internalMarks, subj.scheme)[4]
                                    .requiredEseRaw
                                } / ${subj.scheme === 'practical' ? 50 : 100}`
                              : 'Not Published'}
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCode(subj.courseCode);
                            setActiveTab('grade-predictor');
                          }}
                          className="font-semibold text-teal-700 hover:underline"
                        >
                          Predict Grade →
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: Semester Results (Official ERP Published vs Predicted) */}
      {activeTab === 'semester-results' && (
        <div className="mt-5">
          {filteredSemesterCourses.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
              Official published end-semester results for Semester {selectedSemester} are not published yet. Select an earlier completed semester from the dropdown above.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Subject</th>
                    <th className="px-3.5 py-2.5 font-semibold">Credits</th>
                    <th className="px-3.5 py-2.5 font-semibold">Internal</th>
                    <th className="px-3.5 py-2.5 font-semibold">External</th>
                    <th className="px-3.5 py-2.5 font-semibold">Total</th>
                    <th className="px-3.5 py-2.5 font-semibold">Official Grade</th>
                    <th className="px-3.5 py-2.5 font-semibold">GP</th>
                    <th className="px-3.5 py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredSemesterCourses.map((c) => (
                    <tr key={`${c.semester}-${c.courseCode}`}>
                      <td className="px-3.5 py-2.5">
                        <div className="font-mono text-[11px] font-bold text-teal-700">{c.courseCode}</div>
                        <div className="font-semibold text-slate-900">{c.courseName}</div>
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-700">
                        {c.isAudit ? '0 (Audit)' : c.credits}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-700">
                        {formatMarkValue(c.internalMarks, 50)}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-700">
                        {formatMarkValue(c.externalMarks, 50)}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-900">
                        {formatMarkValue(c.totalMarks, 100)}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900">
                        {c.isAudit ? 'AUDIT' : c.letterGrade}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-bold text-teal-700">
                        {c.isAudit ? '—' : c.gradePoints}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            c.resultStatus === 'PASS' || c.resultStatus === 'AUDIT_PASS'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {c.resultStatus === 'AUDIT_PASS' ? 'Audit Cleared' : c.resultStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: Grade Predictor & Target Grade Calculator */}
      {activeTab === 'grade-predictor' && (
        <div className="mt-5 space-y-5">
          {!selectedSubject || !selectedEval ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
              No subjects available to predict yet.
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Select Subject
                  </label>
                  <select
                    value={selectedSubject.courseCode}
                    onChange={(e) => setSelectedCode(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-teal-600"
                  >
                    {subjects.map((s) => (
                      <option key={s.courseCode} value={s.courseCode}>
                        {s.courseCode} — {s.courseName} ({s.scheme})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Expected Raw ESE (/{selectedSubject.scheme === 'practical' ? 50 : 100})
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={selectedSubject.scheme === 'practical' ? 50 : 100}
                      value={
                        selectedSubject.scheme === 'practical'
                          ? (selectedSubject.endSemesterPractical ?? '')
                          : (selectedSubject.eseMarks ?? '')
                      }
                      placeholder="Enter expected ESE"
                      onChange={(e) =>
                        handleNumericField(
                          selectedSubject.courseCode,
                          selectedSubject.scheme === 'practical' ? 'endSemesterPractical' : 'eseMarks',
                          e.target.value,
                          selectedSubject.scheme === 'practical' ? 50 : 100,
                          'End Semester Exam'
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Target Grade
                    </label>
                    <select
                      value={targetGrade}
                      onChange={(e) =>
                        setTargetGrade(e.target.value as 'A++' | 'A+' | 'B++' | 'B+' | 'C')
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900"
                    >
                      {(['A++', 'A+', 'B++', 'B+', 'C'] as const).map((g) => (
                        <option key={g} value={g}>
                          {g} (GP {SIST_GRADE_POINTS[g as SistGradeLetter]})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Live Prediction Result Card */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {selectedEval.isOfficialGrade ? 'Official ERP Grade' : 'Predicted Grade'}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                        selectedEval.statusLabel === 'Pass'
                          ? 'bg-emerald-100 text-emerald-800'
                          : selectedEval.statusLabel === 'Arrear (RA)'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {selectedEval.effectiveGrade ?? 'Not Published'}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
                    <div>
                      <p className="text-[10px] text-slate-500">Internal</p>
                      <p className="font-bold text-slate-900">
                        {formatMarkValue(selectedEval.internalMarks, 50)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">External</p>
                      <p className="font-bold text-slate-900">
                        {formatMarkValue(selectedEval.externalMarks, 50)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Total</p>
                      <p className="font-bold text-slate-900">
                        {formatMarkValue(selectedEval.totalMarks, 100)}
                      </p>
                    </div>
                  </div>
                  {selectedEval.failedEseMinimum && (
                    <p className="mt-2 text-xs font-semibold text-rose-700">
                      Below 30% End-Semester Exam minimum — results in RA regardless of total marks.
                    </p>
                  )}
                </div>
              </div>

              {/* Minimum ESE Required for Every Grade */}
              <div className="lg:col-span-7">
                {activeTargetReq && (
                  <div
                    className={`mb-4 flex items-center gap-2.5 rounded-xl border p-3.5 text-xs font-semibold ${
                      activeTargetReq.achievable
                        ? 'border-teal-200 bg-teal-50 text-teal-900'
                        : 'border-rose-200 bg-rose-50 text-rose-900'
                    }`}
                  >
                    {activeTargetReq.achievable ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <span>{activeTargetReq.message}</span>
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3.5 py-2.5 font-semibold">Grade</th>
                        <th className="px-3.5 py-2.5 font-semibold">GP</th>
                        <th className="px-3.5 py-2.5 font-semibold">Min Total</th>
                        <th className="px-3.5 py-2.5 font-semibold">Required Raw ESE</th>
                        <th className="px-3.5 py-2.5 font-semibold">Feasibility</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {targetRequirements.map((req) => (
                        <tr
                          key={req.grade}
                          className={req.grade === targetGrade ? 'bg-teal-50/50' : ''}
                        >
                          <td className="px-3.5 py-2 font-mono font-bold text-slate-900">{req.grade}</td>
                          <td className="px-3.5 py-2 font-mono text-slate-700">{req.gradePoints}</td>
                          <td className="px-3.5 py-2 font-mono text-slate-700">{req.targetMarks} / 100</td>
                          <td className="px-3.5 py-2 font-mono font-bold text-slate-900">
                            {req.achievable ? `${req.requiredEseRaw} / ${req.eseMax}` : '—'}
                          </td>
                          <td className="px-3.5 py-2">
                            <span
                              className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                req.achievable
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {req.achievable ? 'Achievable' : 'Target grade not achievable.'}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {targetRequirements.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-3.5 py-5 text-center text-slate-500">
                            Enter CAE / Internal marks first to calculate required ESE marks for each grade.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default SistMarksCalculatorPanel;
