import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Calculator,
  CheckCircle2,
  GraduationCap,
  Layers,
  RotateCcw,
} from 'lucide-react';
import type { ResultsPayload } from '../core/types';
import {
  PRACTICAL_MAX,
  PROJECT_MAX,
  THEORY_MAX,
  adaptErpCaeMarksToSistSubjects,
  calculateAllTargetGradeRequirements,
  calculateCustomMarks,
  calculatePracticalMarks,
  calculateProjectMarks,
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

const SCHEME_LABELS: Record<CourseAssessmentScheme, string> = {
  theory: 'Theory',
  practical: 'Practical / Lab',
  project: 'Project / Viva',
  custom: 'Custom / Pre-Scaled',
};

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
              // Once student edits raw assessment inputs locally, compute from local inputs
              erpPreScaledInternal:
                patch.cae1 !== undefined ||
                patch.cae2 !== undefined ||
                patch.assignment !== undefined ||
                patch.continuousAssessment !== undefined ||
                patch.modelPractical !== undefined ||
                patch.review1 !== undefined ||
                patch.review2 !== undefined ||
                patch.guideAssessment !== undefined ||
                patch.customInternal !== undefined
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

  const evaluateSubject = (subj: SistMarksSubjectRecord) => {
    if (subj.scheme === 'practical') {
      return calculatePracticalMarks({
        continuousAssessment: subj.continuousAssessment,
        modelPractical: subj.modelPractical,
        endSemesterPractical: subj.endSemesterPractical,
        erpInternalMarks: subj.erpInternalMarks,
        erpPreScaledInternal: subj.erpPreScaledInternal,
        officialGrade: subj.officialGrade,
      });
    }
    if (subj.scheme === 'project') {
      return calculateProjectMarks({
        review1: subj.review1 ?? null,
        review2: subj.review2 ?? null,
        guideAssessment: subj.guideAssessment ?? null,
        vivaVoce: subj.vivaVoce ?? null,
        erpInternalMarks: subj.erpInternalMarks,
        erpPreScaledInternal: subj.erpPreScaledInternal,
        officialGrade: subj.officialGrade,
      });
    }
    if (subj.scheme === 'custom') {
      return calculateCustomMarks({
        internalMarks: subj.customInternal ?? null,
        internalMax: subj.customInternalMax ?? 50,
        externalMarks: subj.customExternal ?? null,
        externalMax: subj.customExternalMax ?? 50,
        erpInternalMarks: subj.erpInternalMarks,
        erpPreScaledInternal: subj.erpPreScaledInternal,
        officialGrade: subj.officialGrade,
      });
    }
    return calculateTheoryMarks({
      cae1: subj.cae1,
      cae1Maximum: subj.cae1Maximum ?? THEORY_MAX.cae1,
      cae2: subj.cae2,
      cae2Maximum: subj.cae2Maximum ?? THEORY_MAX.cae2,
      assignment: subj.assignment,
      assignmentMaximum: subj.assignmentMaximum ?? THEORY_MAX.assignment,
      eseMarks: subj.eseMarks,
      erpInternalMarks: subj.erpInternalMarks,
      erpPreScaledInternal: subj.erpPreScaledInternal,
      officialGrade: subj.officialGrade,
    });
  };

  const selectedEval = selectedSubject ? evaluateSubject(selectedSubject) : null;
  const targetRequirements = useMemo(() => {
    if (!selectedSubject || selectedEval?.internalMarks === null || selectedEval === null) {
      return [];
    }
    return calculateAllTargetGradeRequirements(selectedEval.internalMarks, selectedSubject.scheme, {
      internalMax: selectedSubject.customInternalMax,
      externalMax: selectedSubject.customExternalMax,
    });
  }, [selectedSubject, selectedEval]);

  const activeTargetReq = targetRequirements.find((r) => r.grade === targetGrade) ?? null;

  const filteredSemesterCourses = useMemo(
    () => semesterCourses.filter((c) => c.semester === selectedSemester),
    [semesterCourses, selectedSemester]
  );

  const selectedEseMax =
    selectedSubject?.scheme === 'practical'
      ? PRACTICAL_MAX.endSemPractical
      : selectedSubject?.scheme === 'project'
        ? PROJECT_MAX.vivaVoce
        : selectedSubject?.scheme === 'custom'
          ? (selectedSubject.customExternalMax ?? 50)
          : THEORY_MAX.eseRaw;

  const selectedEseField: keyof SistMarksSubjectRecord =
    selectedSubject?.scheme === 'practical'
      ? 'endSemesterPractical'
      : selectedSubject?.scheme === 'project'
        ? 'vivaVoce'
        : selectedSubject?.scheme === 'custom'
          ? 'customExternal'
          : 'eseMarks';

  const selectedEseValue =
    selectedSubject?.scheme === 'practical'
      ? (selectedSubject.endSemesterPractical ?? '')
      : selectedSubject?.scheme === 'project'
        ? (selectedSubject.vivaVoce ?? '')
        : selectedSubject?.scheme === 'custom'
          ? (selectedSubject.customExternal ?? '')
          : (selectedSubject?.eseMarks ?? '');

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      {/* Header + Semester Selector */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
            <Calculator className="h-3.5 w-3.5" />
            Sathyabama Regulations 2019 &amp; 2023 · Read-Only Marks &amp; Grade Engine
          </div>
          <h2 className="mt-1 font-display text-3xl leading-none tracking-wide text-slate-900 dark:text-slate-100">
            CAE Internal Marks, Semester Results &amp; Grade Predictor
          </h2>
          <p className="mt-1.5 max-w-2xl text-xs text-slate-600 dark:text-slate-400">
            Supports Theory (CAE 1/max×20 + CAE 2/max×20 + Assignment/max×10 = 50), Practical (CA /30 + Model ×0.4 = 50), Project (Reviews + Guide = 50), and Custom course schemes. Local edits simulate grades without ever modifying official ERP records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            className="text-xs font-semibold text-slate-600 dark:text-slate-400"
            htmlFor="sist-marks-sem-select"
          >
            Semester:
          </label>
          <select
            id="sist-marks-sem-select"
            value={selectedSemester}
            onChange={(e) => setSelectedSemester(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to ERP
          </button>
        </div>
      </div>

      {/* 3 Sub-Tabs */}
      <div className="mt-5 flex flex-wrap gap-1.5 border-b border-slate-200 pb-3 dark:border-slate-800">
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
                  ? 'bg-slate-900 text-white dark:bg-teal-600 dark:text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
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
          className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{validationError}</span>
        </div>
      )}

      {/* SUB-TAB 1: CAE & Internal Marks */}
      {activeTab === 'cae-internal' && (
        <div className="mt-5 space-y-4">
          {subjects.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              No CAE marks published yet for this semester. Sync your read-only ERP session or load a local What-If preview above.
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {subjects.map((subj) => {
                const ev = evaluateSubject(subj);
                const internalPct =
                  ev.internalMarks !== null ? (ev.internalMarks / Math.max(1, ev.internalMax)) * 100 : 0;
                const cae1Max = subj.cae1Maximum ?? THEORY_MAX.cae1;
                const cae2Max = subj.cae2Maximum ?? THEORY_MAX.cae2;
                const assignMax = subj.assignmentMaximum ?? THEORY_MAX.assignment;

                return (
                  <div
                    key={subj.courseCode}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-teal-700 dark:text-teal-400">
                            {subj.courseCode}
                          </span>
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {SCHEME_LABELS[subj.scheme]}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              ev.calculationMode === 'erp-provided'
                                ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300'
                                : 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300'
                            }`}
                          >
                            {ev.calculationMode === 'erp-provided'
                              ? 'ERP Provided (Read-Only)'
                              : 'Local Regulation Estimate'}
                          </span>
                        </div>
                        <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                          {subj.courseName}
                        </h3>
                      </div>

                      <select
                        aria-label={`Assessment scheme for ${subj.courseCode}`}
                        value={subj.scheme}
                        onChange={(e) =>
                          updateSubject(subj.courseCode, {
                            scheme: e.target.value as CourseAssessmentScheme,
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <option value="theory">Theory</option>
                        <option value="practical">Practical / Lab</option>
                        <option value="project">Project / Viva</option>
                        <option value="custom">Custom</option>
                      </select>
                    </div>

                    {/* Editable Inputs per Scheme */}
                    {subj.scheme === 'theory' && (
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                            CAE 1 (/{cae1Max})
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={cae1Max}
                            step={0.5}
                            value={subj.cae1 ?? ''}
                            placeholder="Not Pub."
                            onChange={(e) =>
                              handleNumericField(subj.courseCode, 'cae1', e.target.value, cae1Max, 'CAE 1')
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <p className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            → {ev.cae1Converted !== null ? ev.cae1Converted.toFixed(1) : '—'}/20
                          </p>
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                            CAE 2 (/{cae2Max})
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={cae2Max}
                            step={0.5}
                            value={subj.cae2 ?? ''}
                            placeholder="Not Pub."
                            onChange={(e) =>
                              handleNumericField(subj.courseCode, 'cae2', e.target.value, cae2Max, 'CAE 2')
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <p className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            → {ev.cae2Converted !== null ? ev.cae2Converted.toFixed(1) : '—'}/20
                          </p>
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                            Assign. (/{assignMax})
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={assignMax}
                            step={1}
                            value={subj.assignment ?? ''}
                            placeholder="Not Pub."
                            onChange={(e) =>
                              handleNumericField(
                                subj.courseCode,
                                'assignment',
                                e.target.value,
                                assignMax,
                                'Assignment'
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <p className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            → {ev.assignmentConverted !== null ? ev.assignmentConverted.toFixed(1) : '—'}/10
                          </p>
                        </div>
                      </div>
                    )}

                    {subj.scheme === 'practical' && (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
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
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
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
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <p className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            ×0.4 = {ev.modelConverted !== null ? ev.modelConverted.toFixed(1) : '—'}/20
                          </p>
                        </div>
                      </div>
                    )}

                    {subj.scheme === 'project' && (
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                            Review 1 (/20)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={PROJECT_MAX.review1}
                            step={0.5}
                            value={subj.review1 ?? ''}
                            placeholder="Not Pub."
                            onChange={(e) =>
                              handleNumericField(
                                subj.courseCode,
                                'review1',
                                e.target.value,
                                PROJECT_MAX.review1,
                                'Review 1'
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                            Review 2 (/20)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={PROJECT_MAX.review2}
                            step={0.5}
                            value={subj.review2 ?? ''}
                            placeholder="Not Pub."
                            onChange={(e) =>
                              handleNumericField(
                                subj.courseCode,
                                'review2',
                                e.target.value,
                                PROJECT_MAX.review2,
                                'Review 2'
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                            Guide (/10)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={PROJECT_MAX.guideAssessment}
                            step={0.5}
                            value={subj.guideAssessment ?? ''}
                            placeholder="Not Pub."
                            onChange={(e) =>
                              handleNumericField(
                                subj.courseCode,
                                'guideAssessment',
                                e.target.value,
                                PROJECT_MAX.guideAssessment,
                                'Guide Assessment'
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                        </div>
                      </div>
                    )}

                    {subj.scheme === 'custom' && (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                            Internal Marks (/{subj.customInternalMax ?? 50})
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={subj.customInternalMax ?? 50}
                            step={0.5}
                            value={subj.customInternal ?? ''}
                            placeholder="Not Pub."
                            onChange={(e) =>
                              handleNumericField(
                                subj.courseCode,
                                'customInternal',
                                e.target.value,
                                subj.customInternalMax ?? 50,
                                'Custom Internal'
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                            Internal Max
                          </label>
                          <input
                            type="number"
                            min={10}
                            max={100}
                            step={5}
                            value={subj.customInternalMax ?? 50}
                            onChange={(e) => {
                              const nextMax = Math.max(10, Math.min(100, Number(e.target.value) || 50));
                              updateSubject(subj.courseCode, {
                                customInternalMax: nextMax,
                                customExternalMax: Math.max(0, 100 - nextMax),
                              });
                            }}
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                        </div>
                      </div>
                    )}

                    {/* Internal Total Progress */}
                    <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Converted Internal Marks
                        </span>
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {formatMarkValue(ev.internalMarks, ev.internalMax)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-teal-600 transition-all dark:bg-teal-500"
                          style={{ width: `${Math.min(100, Math.max(0, internalPct))}%` }}
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          Pass min external:{' '}
                          <strong className="font-mono text-slate-800 dark:text-slate-200">
                            {ev.internalMarks !== null
                              ? (() => {
                                  const req = calculateAllTargetGradeRequirements(
                                    ev.internalMarks,
                                    subj.scheme,
                                    {
                                      internalMax: subj.customInternalMax,
                                      externalMax: subj.customExternalMax,
                                    }
                                  )[4];
                                  return `${req.requiredEseRaw} / ${req.eseMax}`;
                                })()
                              : 'Not Published'}
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCode(subj.courseCode);
                            setActiveTab('grade-predictor');
                          }}
                          className="font-semibold text-teal-700 hover:underline dark:text-teal-400"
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
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              Official published end-semester results for Semester {selectedSemester} are not published yet. Select an earlier completed semester from the dropdown above.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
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
                <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
                  {filteredSemesterCourses.map((c) => (
                    <tr key={`${c.semester}-${c.courseCode}`}>
                      <td className="px-3.5 py-2.5">
                        <div className="font-mono text-[11px] font-bold text-teal-700 dark:text-teal-400">
                          {c.courseCode}
                        </div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {c.courseName}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-700 dark:text-slate-300">
                        {c.isAudit ? '0 (Audit)' : c.credits}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-700 dark:text-slate-300">
                        {formatMarkValue(c.internalMarks, 50)}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-700 dark:text-slate-300">
                        {formatMarkValue(c.externalMarks, 50)}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {formatMarkValue(c.totalMarks, 100)}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900 dark:text-slate-100">
                        {c.isAudit ? 'AUDIT' : c.letterGrade}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-bold text-teal-700 dark:text-teal-400">
                        {c.isAudit ? '—' : c.gradePoints}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            c.resultStatus === 'PASS' || c.resultStatus === 'AUDIT_PASS'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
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
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              No subjects available to predict yet.
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Select Subject
                  </label>
                  <select
                    value={selectedSubject.courseCode}
                    onChange={(e) => setSelectedCode(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {subjects.map((s) => (
                      <option key={s.courseCode} value={s.courseCode}>
                        {s.courseCode} — {s.courseName} ({SCHEME_LABELS[s.scheme]})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Expected Raw External (/{selectedEseMax})
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={selectedEseMax}
                      value={selectedEseValue}
                      placeholder="Enter expected marks"
                      onChange={(e) =>
                        handleNumericField(
                          selectedSubject.courseCode,
                          selectedEseField,
                          e.target.value,
                          selectedEseMax,
                          'External Assessment'
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Target Grade
                    </label>
                    <select
                      value={targetGrade}
                      onChange={(e) =>
                        setTargetGrade(e.target.value as 'A++' | 'A+' | 'B++' | 'B+' | 'C')
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {selectedEval.isOfficialGrade ? 'Official ERP Grade' : 'Predicted Grade'}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                        selectedEval.statusLabel === 'Pass'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : selectedEval.statusLabel === 'Arrear (RA)'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {selectedEval.effectiveGrade ?? 'Not Published'}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
                    <div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">Internal</p>
                      <p className="font-bold text-slate-900 dark:text-slate-100">
                        {formatMarkValue(selectedEval.internalMarks, selectedEval.internalMax)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">External</p>
                      <p className="font-bold text-slate-900 dark:text-slate-100">
                        {formatMarkValue(selectedEval.externalMarks, selectedEval.externalMax)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">Total</p>
                      <p className="font-bold text-slate-900 dark:text-slate-100">
                        {formatMarkValue(selectedEval.totalMarks, selectedEval.totalMax)}
                      </p>
                    </div>
                  </div>
                  {selectedEval.failedEseMinimum && (
                    <p className="mt-2 text-xs font-semibold text-rose-700 dark:text-rose-400">
                      Below 30% End-Semester minimum — results in RA regardless of total marks.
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
                        ? 'border-teal-200 bg-teal-50 text-teal-900 dark:border-teal-800/60 dark:bg-teal-950/50 dark:text-teal-200'
                        : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200'
                    }`}
                  >
                    {activeTargetReq.achievable ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    )}
                    <span>{activeTargetReq.message}</span>
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                      <tr>
                        <th className="px-3.5 py-2.5 font-semibold">Grade</th>
                        <th className="px-3.5 py-2.5 font-semibold">GP</th>
                        <th className="px-3.5 py-2.5 font-semibold">Min Total</th>
                        <th className="px-3.5 py-2.5 font-semibold">Required External</th>
                        <th className="px-3.5 py-2.5 font-semibold">Feasibility</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
                      {targetRequirements.map((req) => (
                        <tr
                          key={req.grade}
                          className={
                            req.grade === targetGrade ? 'bg-teal-50/50 dark:bg-teal-950/30' : ''
                          }
                        >
                          <td className="px-3.5 py-2 font-mono font-bold text-slate-900 dark:text-slate-100">
                            {req.grade}
                          </td>
                          <td className="px-3.5 py-2 font-mono text-slate-700 dark:text-slate-300">
                            {req.gradePoints}
                          </td>
                          <td className="px-3.5 py-2 font-mono text-slate-700 dark:text-slate-300">
                            {req.targetMarks} / 100
                          </td>
                          <td className="px-3.5 py-2 font-mono font-bold text-slate-900 dark:text-slate-100">
                            {req.achievable ? `${req.requiredEseRaw} / ${req.eseMax}` : '—'}
                          </td>
                          <td className="px-3.5 py-2">
                            <span
                              className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                req.achievable
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              }`}
                            >
                              {req.achievable ? 'Achievable' : 'Target grade not achievable.'}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {targetRequirements.length === 0 && (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-3.5 py-5 text-center text-slate-500 dark:text-slate-400"
                          >
                            Enter CAE / Internal marks first to calculate required external marks for each grade.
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
